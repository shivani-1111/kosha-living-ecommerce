/**
 * Transactional email. With SMTP_URL set, mail is sent through that server
 * (Amazon SES, Postmark, Resend SMTP, etc.). Without it, messages are logged to
 * the console so flows can be exercised in development.
 */
import nodemailer from 'nodemailer';
import { env } from '../env';
import type { Order } from '../../../shared/types';

const transport = env.SMTP_URL ? nodemailer.createTransport(env.SMTP_URL) : null;
const inr = (n: number) => `₹${n.toLocaleString('en-IN')}`;

export async function sendMail(to: string, subject: string, text: string) {
  if (!transport) {
    console.info(`\n[mail:dev] To: ${to}\nSubject: ${subject}\n${text}\n`);
    return;
  }
  await transport.sendMail({ from: env.MAIL_FROM, to, subject, text });
}

export const mails = {
  verifyEmail: (to: string, name: string, link: string) =>
    sendMail(to, 'Confirm your email for Kosha Living', `Hi ${name},\n\nPlease confirm your email address:\n${link}\n\nThis link expires in 48 hours.\n\nKosha Living`),
  passwordReset: (to: string, code: string) =>
    sendMail(to, 'Your Kosha Living password reset code', `Your reset code is ${code}. It expires in 30 minutes.\n\nIf you did not ask to reset your password, you can ignore this email.`),
  orderConfirmed: (o: Order) =>
    sendMail(
      o.email,
      `Order ${o.number} confirmed`,
      `Hi ${o.customerName},\n\nThank you for your order.\n\n${o.items.map((i) => `${i.qty} × ${i.name}${i.variantLabel ? ` (${i.variantLabel})` : ''}  ${inr(i.lineTotal)}`).join('\n')}\n\nTotal: ${inr(o.total)} (includes ${inr(o.taxIncluded)} GST)\nPayment: ${o.paymentMethod === 'cod' ? 'Cash on Delivery' : 'Paid'}\n\nTrack your order: ${env.PUBLIC_WEB_URL}/account/orders/${o.number}\n\nKosha Living`,
    ),
  orderStatus: (o: Order) =>
    sendMail(o.email, `Order ${o.number}: ${o.status}`, `Hi ${o.customerName},\n\nYour order ${o.number} is now: ${o.status}.${o.trackingNumber ? `\nTracking: ${o.carrier} ${o.trackingNumber}` : ''}\n\n${env.PUBLIC_WEB_URL}/account/orders/${o.number}`),
};
