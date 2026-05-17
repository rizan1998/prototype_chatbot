#!/bin/bash
# Setup Hermes AI Multi-Tenant
# Jalankan setelah Docker/postgres sudah running

echo "=== Hermes AI Multi-Tenant Setup ==="

echo "1. Install backend dependencies..."
cd backend && npm install

echo "2. Generate Prisma client..."
npx prisma generate

echo "3. Run database migration..."
npx prisma migrate dev --name add-multi-tenant

echo "4. Seed default data..."
npx prisma db seed

echo ""
echo "=== Setup complete! ==="
echo ""
echo "Backend: http://localhost:3000"
echo "Swagger: http://localhost:3000/api"
echo "Default login: admin@hermes.ai / admin123"
echo ""
echo "Run: cd backend && npm run start:dev"
