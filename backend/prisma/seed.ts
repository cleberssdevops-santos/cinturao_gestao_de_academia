import { PrismaClient, Role, Belt, AthleteStatus } from '@prisma/client';
import * as argon2 from 'argon2';

const prisma = new PrismaClient();

async function main() {
  console.log('Iniciando seed do banco keyBJJ_db...');

  // 1. Tenants (Unidades da Academia)
  const mainTenant = await prisma.tenant.upsert({
    where: { slug: 'key-pessoa-matriz' },
    update: { name: 'Profº Key Pessoa — Matriz', isActive: true },
    create: {
      name: 'Profº Key Pessoa — Matriz',
      slug: 'key-pessoa-matriz',
      isActive: true,
    },
  });

  const branchTenant = await prisma.tenant.upsert({
    where: { slug: 'key-pessoa-filial' },
    update: { name: 'KP Team — Unidade Filial', isActive: true },
    create: {
      name: 'KP Team — Unidade Filial',
      slug: 'key-pessoa-filial',
      isActive: true,
    },
  });

  // 2. Usuário Administrador Inicial
  const adminPasswordHash = await argon2.hash('Admin@123');
  const adminUser = await prisma.user.upsert({
    where: { email: 'admin@keybjj.com.br' },
    update: { name: 'Administrador KeyBJJ', isActive: true },
    create: {
      name: 'Administrador KeyBJJ',
      email: 'admin@keybjj.com.br',
      passwordHash: adminPasswordHash,
      isActive: true,
    },
  });

  // 3. Vínculos Multi-Tenant
  await prisma.tenantUser.upsert({
    where: { userId_tenantId: { userId: adminUser.id, tenantId: mainTenant.id } },
    update: { role: Role.SUPER_ADMIN },
    create: {
      userId: adminUser.id,
      tenantId: mainTenant.id,
      role: Role.SUPER_ADMIN,
    },
  });

  await prisma.tenantUser.upsert({
    where: { userId_tenantId: { userId: adminUser.id, tenantId: branchTenant.id } },
    update: { role: Role.TENANT_ADMIN },
    create: {
      userId: adminUser.id,
      tenantId: branchTenant.id,
      role: Role.TENANT_ADMIN,
    },
  });

  // 4. Atletas de exemplo na Matriz (idempotente por CPF dentro do tenant)
  const sampleAthletes = [
    {
      fullName: 'Key Pessoa',
      nickname: 'Profº Key',
      cpf: '00000000191',
      birthDate: new Date('1986-05-14'),
      gender: 'Masculino',
      email: 'key@keybjj.com.br',
      phone: '(85) 99999-0001',
      emergencyContactName: 'Equipe KP',
      emergencyContactPhone: '(85) 99999-0000',
      belt: Belt.BLACK,
      stripes: 3,
      weightCategory: 'Médio',
      status: AthleteStatus.ACTIVE,
      medicalClearance: true,
      notes: 'Professor responsável pela Team Association.',
    },
    {
      fullName: 'Lucas Andrade Silva',
      nickname: 'Lucão',
      cpf: '00000000272',
      birthDate: new Date('1995-08-22'),
      gender: 'Masculino',
      email: 'lucas.andrade@example.com',
      phone: '(85) 99811-2233',
      emergencyContactName: 'Mariana Silva',
      emergencyContactPhone: '(85) 99811-2200',
      belt: Belt.BROWN,
      stripes: 2,
      weightCategory: 'Meio-Pesado',
      status: AthleteStatus.ACTIVE,
      medicalClearance: true,
      notes: 'Competidor da equipe principal.',
    },
    {
      fullName: 'Beatriz Oliveira Costa',
      nickname: 'Bia',
      cpf: '00000000353',
      birthDate: new Date('1998-03-10'),
      gender: 'Feminino',
      email: 'beatriz.costa@example.com',
      phone: '(85) 99722-3344',
      emergencyContactName: 'Carlos Costa',
      emergencyContactPhone: '(85) 99722-3300',
      belt: Belt.PURPLE,
      stripes: 3,
      weightCategory: 'Pena',
      status: AthleteStatus.ACTIVE,
      medicalClearance: true,
      notes: 'Foco em campeonatos estaduais.',
    },
    {
      fullName: 'Rafael Mendes Rocha',
      nickname: 'Rafa',
      cpf: '00000000434',
      birthDate: new Date('2001-11-05'),
      gender: 'Masculino',
      email: 'rafael.rocha@example.com',
      phone: '(85) 99633-4455',
      emergencyContactName: 'Ana Rocha',
      emergencyContactPhone: '(85) 99633-4400',
      belt: Belt.BLUE,
      stripes: 4,
      weightCategory: 'Leve',
      status: AthleteStatus.ACTIVE,
      medicalClearance: true,
      notes: 'Pronto para avaliação de faixa roxa.',
    },
    {
      fullName: 'Camila Ferreira Lima',
      nickname: 'Cami',
      cpf: '00000000515',
      birthDate: new Date('2003-07-19'),
      gender: 'Feminino',
      email: 'camila.lima@example.com',
      phone: '(85) 99544-5566',
      emergencyContactName: 'Paulo Lima',
      emergencyContactPhone: '(85) 99544-5500',
      belt: Belt.BLUE,
      stripes: 1,
      weightCategory: 'Pluma',
      status: AthleteStatus.FROZEN,
      medicalClearance: false,
      notes: 'Matrícula trancada por 60 dias (viagem a trabalho).',
    },
    {
      fullName: 'João Pedro Martins',
      nickname: 'JP',
      cpf: '00000000604',
      birthDate: new Date('2006-01-30'),
      gender: 'Masculino',
      email: 'joao.martins@example.com',
      phone: '(85) 99455-6677',
      emergencyContactName: 'Roberto Martins',
      emergencyContactPhone: '(85) 99455-6600',
      belt: Belt.WHITE,
      stripes: 2,
      weightCategory: 'Galo',
      status: AthleteStatus.ACTIVE,
      medicalClearance: true,
      notes: 'Iniciou nos fundamentos em janeiro.',
    },
    {
      fullName: 'Diego Santana Alves',
      nickname: 'Diegão',
      cpf: '00000000787',
      birthDate: new Date('1992-09-12'),
      gender: 'Masculino',
      email: 'diego.alves@example.com',
      phone: '(85) 99366-7788',
      emergencyContactName: 'Fernanda Alves',
      emergencyContactPhone: '(85) 99366-7700',
      belt: Belt.WHITE,
      stripes: 0,
      weightCategory: 'Pesado',
      status: AthleteStatus.INACTIVE,
      medicalClearance: false,
      notes: 'Aguardando renovação de atestado médico.',
    },
  ];

  for (const athlete of sampleAthletes) {
    await prisma.athlete.upsert({
      where: {
        tenantId_cpf: {
          tenantId: mainTenant.id,
          cpf: athlete.cpf,
        },
      },
      update: {
        fullName: athlete.fullName,
        nickname: athlete.nickname,
        belt: athlete.belt,
        stripes: athlete.stripes,
        weightCategory: athlete.weightCategory,
        status: athlete.status,
      },
      create: {
        tenantId: mainTenant.id,
        ...athlete,
      },
    });
  }

  // 5. Turmas de exemplo na Matriz (idempotente por nome + tenant)
  const sampleClasses = [
    {
      name: 'Fundamentos',
      instructorName: 'Profº Key Pessoa',
      daysOfWeek: 'Seg, Qua, Sex',
      startTime: '18:30',
      endTime: '19:45',
    },
    {
      name: 'Avançado / Competição',
      instructorName: 'Profº Key Pessoa',
      daysOfWeek: 'Seg, Qua, Sex',
      startTime: '20:00',
      endTime: '21:30',
    },
    {
      name: 'Jiu-Jitsu Kids',
      instructorName: 'Instr. Lucas Andrade',
      daysOfWeek: 'Ter, Qui',
      startTime: '17:30',
      endTime: '18:30',
    },
    {
      name: 'No-Gi / Submission',
      instructorName: 'Profº Key Pessoa',
      daysOfWeek: 'Ter, Qui',
      startTime: '19:30',
      endTime: '21:00',
    },
  ];

  const existingClasses = await prisma.classGroup.findMany({
    where: { tenantId: mainTenant.id },
  });

  for (const cls of sampleClasses) {
    if (!existingClasses.some((c) => c.name === cls.name)) {
      await prisma.classGroup.create({
        data: {
          tenantId: mainTenant.id,
          ...cls,
          isActive: true,
        },
      });
    }
  }

  console.log('Seed finalizado com sucesso!');
  console.log('Tenant principal:', mainTenant.name, `(${mainTenant.slug})`);
  console.log('Tenant filial:   ', branchTenant.name, `(${branchTenant.slug})`);
  console.log('Admin login:     ', adminUser.email, '/ Admin@123');
}

main()
  .catch((error) => {
    console.error('Erro ao executar seed:', error);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
