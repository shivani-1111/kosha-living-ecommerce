import { env, razorpayEnabled, s3Enabled } from './env';
import { createApp } from './app';
import { prisma } from './db';

const app = createApp();
const server = app.listen(env.PORT, () => {
  console.log(`Kosha API listening on http://localhost:${env.PORT}`);
  console.log(`  payments: ${razorpayEnabled ? 'Razorpay' : env.PAYMENT_TEST_MODE ? 'TEST MODE (simulated, no money moves)' : 'online payments disabled (COD only)'}`);
  console.log(`  storage:  ${s3Enabled ? `S3 bucket ${env.S3_BUCKET}` : 'local ./uploads'}`);
});

const shutdown = async () => {
  server.close();
  await prisma.$disconnect();
  process.exit(0);
};
process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);
