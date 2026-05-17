import { PrismaClient } from '@prisma/client';
import * as bcrypt from 'bcrypt';

const prisma = new PrismaClient();

async function main() {
  let company = await prisma.company.findFirst();

  if (!company) {
    company = await prisma.company.create({
      data: {
        name: 'Default Company',
        systemPrompt: 'Anda adalah asisten yang membantu. Jawablah pertanyaan berdasarkan informasi yang tersedia.',
        llmProvider: 'ollama',
        llmModel: 'tinyllama',
      },
    });
    console.log(`Created default company: ${company.id}`);

    const hashed = await bcrypt.hash('admin123', 10);
    await prisma.user.create({
      data: {
        email: 'admin@hermes.ai',
        password: hashed,
        companyId: company.id,
      },
    });
    console.log('Created admin user: admin@hermes.ai / admin123');
  } else {
    console.log(`Company already exists: ${company.name} (${company.id})`);
  }

  const csIntents = await prisma.csIntent.count({ where: { companyId: company.id } });
  if (csIntents === 0) {
    await prisma.csIntent.createMany({
      data: [
        {
          companyId: company.id,
          intent: 'greeting',
          priority: 1,
          patterns: ['halo', 'hai', 'hi', 'hey', 'hello', 'assalamualaikum'],
          response: 'Halo! Ada yang bisa saya bantu?',
        },
        {
          companyId: company.id,
          intent: 'greeting',
          priority: 2,
          patterns: ['selamat pagi', 'pagi'],
          response: 'Selamat pagi! Ada yang bisa saya bantu?',
        },
        {
          companyId: company.id,
          intent: 'greeting',
          priority: 3,
          patterns: ['selamat siang', 'siang'],
          response: 'Selamat siang! Ada yang bisa saya bantu?',
        },
        {
          companyId: company.id,
          intent: 'greeting',
          priority: 4,
          patterns: ['selamat sore', 'sore'],
          response: 'Selamat sore! Ada yang bisa saya bantu?',
        },
        {
          companyId: company.id,
          intent: 'greeting',
          priority: 5,
          patterns: ['selamat malam', 'malam'],
          response: 'Selamat malam! Ada yang bisa saya bantu?',
        },
        {
          companyId: company.id,
          intent: 'greeting',
          priority: 6,
          patterns: ['apa kabar', 'kabar'],
          response: 'Kabar baik, terima kasih! Ada yang bisa saya bantu hari ini?',
        },
        {
          companyId: company.id,
          intent: 'thanks',
          priority: 10,
          patterns: ['terima kasih', 'makasih', 'trims', 'thanks', 'thank'],
          response: 'Sama-sama! Senang bisa membantu. Ada lagi yang bisa saya bantu?',
        },
        {
          companyId: company.id,
          intent: 'farewell',
          priority: 20,
          patterns: ['selamat tinggal', 'sampai jumpa', 'dadah', 'bye', 'goodbye'],
          response: 'Terima kasih sudah menghubungi kami. Silakan datang kembali jika ada pertanyaan lain!',
        },
        {
          companyId: company.id,
          intent: 'identity',
          priority: 30,
          patterns: ['kamu siapa', 'siapa kamu', 'nama kamu', 'namamu siapa', 'kamu ini siapa'],
          response: 'Saya adalah asisten virtual CS dari klinik ini. Ada yang bisa saya bantu?',
        },
        {
          companyId: company.id,
          intent: 'identity',
          priority: 31,
          patterns: ['kamu bisa apa', 'bisa apa', 'fungsi kamu', 'kegunaan kamu'],
          response: 'Saya bisa membantu menjawab pertanyaan seputar layanan klinik, jadwal dokter, dan informasi lainnya. Silakan tanya apa saja!',
        },
        {
          companyId: company.id,
          intent: 'confusion',
          priority: 40,
          patterns: ['bingung', 'pusing', 'tidak mengerti', 'nggak ngerti', 'bantuan', 'tolong'],
          response: 'Tentu, saya siap membantu! Silakan tanyakan apa yang Anda butuhkan, misalnya informasi jadwal dokter, alamat klinik, atau layanan yang tersedia.',
        },
        {
          companyId: company.id,
          intent: 'out_of_scope',
          priority: 100,
          patterns: [],
          response: 'Maaf, informasi yang Anda tanyakan belum tersedia di dokumen kami. Silakan hubungi admin klinik untuk bantuan lebih lanjut.',
        },
      ],
    });
    console.log(`Created ${12} CS intent templates`);
  } else {
    console.log(`CS intents already exist, skipping seed`);
  }

  console.log('');
  console.log('=== IMPORTANT ===');
  console.log('If you have existing data (sessions, messages, documents),');
  console.log('run this SQL in PostgreSQL to link them to the default company:');
  console.log('');
  console.log(`UPDATE "ChatSession" SET "companyId" = '${company.id}' WHERE "companyId" IS NULL;`);
  console.log(`UPDATE "ChatMessage" SET "companyId" = '${company.id}' WHERE "companyId" IS NULL;`);
  console.log(`UPDATE "Document" SET "companyId" = '${company.id}' WHERE "companyId" IS NULL;`);
  console.log('');
  console.log('Seed completed!');
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
