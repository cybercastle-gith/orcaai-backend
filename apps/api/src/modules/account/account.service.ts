import { hash, verify } from '@node-rs/argon2';
import { AccountStatus, PlanCode, prisma } from '@orcaai/db';

import { HttpError } from '../../errors.js';
import type { AccountPublic, CreateAccountInput } from './account.schema.js';
import { generateToken } from '../../lib/jwt.js';

/** Violação de unique constraint do Prisma. */
function isUniqueViolation(error: unknown): boolean {
  return typeof error === 'object' && error !== null && 'code' in error && error.code === 'P2002';
}

export interface LoginResponse {
  account: AccountPublic;
  token: string;
}

export class AccountService {
  /**
   * Cria uma conta nova. Toda conta nasce em TRIAL/ONBOARDING — o plano só muda
   * depois, quando a primeira cobrança é paga.
   */
  public async create(input: CreateAccountInput): Promise<AccountPublic> {
    const passwordHash = await hash(input.password);

    try {
      const account = await prisma.account.create({
        data: {
          email: input.email,
          passwordHash,
          ownerName: input.ownerName,
          tradeName: input.tradeName,
          document: input.document,
          phone: input.phone,
          addressLine: input.addressLine,
          planCode: PlanCode.TRIAL,
          status: AccountStatus.ONBOARDING,
        },
        select: {
          id: true,
          email: true,
          ownerName: true,
          tradeName: true,
          phone: true,
          planCode: true,
          status: true,
          onboardingDone: true,
          createdAt: true,
        },
      });

      return account;
    } catch (error) {
      // o unique de email é a única constraint que o cliente pode colidir aqui
      if (isUniqueViolation(error)) {
        throw HttpError.conflict('Já existe uma conta com este e-mail.');
      }
      throw error;
    }
  }

  public async login(email: string, password: string): Promise<LoginResponse> {
    const account = await prisma.account.findUnique({
      where: { email },
      select: {
        id: true,
        email: true,
        ownerName: true,
        tradeName: true,
        phone: true,
        planCode: true,
        status: true,
        onboardingDone: true,
        createdAt: true,
        passwordHash: true,
      },
    });

    if (!account) {
      throw HttpError.unauthorized('E-mail ou senha inválidos.');
    }

    const isPasswordValid = await verify(account.passwordHash, password);

    if (!isPasswordValid) {
      throw HttpError.unauthorized('E-mail ou senha inválidos.');
    }

    // Remove passwordHash da resposta
    const { passwordHash, ...accountPublic } = account;

    // Gera token JWT
    const token = generateToken({
      accountId: account.id,
      email: account.email,
    });

    return {
      account: accountPublic,
      token,
    };
  }
}
