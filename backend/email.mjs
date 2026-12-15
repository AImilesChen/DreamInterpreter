import nodemailer from 'nodemailer';

export function smtpSender(env, origin) {
  if (!env.DREAM_SMTP_URL || !env.DREAM_EMAIL_FROM) return null;
  const endpoint = new URL(env.DREAM_SMTP_URL);
  if (!['smtp:', 'smtps:'].includes(endpoint.protocol)) throw new Error('Invalid SMTP protocol.');
  const transport = nodemailer.createTransport({
    host: endpoint.hostname,
    port: Number(endpoint.port) || (endpoint.protocol === 'smtps:' ? 465 : 587),
    secure: endpoint.protocol === 'smtps:',
    requireTLS: endpoint.protocol === 'smtp:',
    auth: endpoint.username ? {user: decodeURIComponent(endpoint.username), pass: decodeURIComponent(endpoint.password)} : undefined,
    connectionTimeout: 10_000,
    socketTimeout: 15_000,
  });
  return async (address, token) => {
    const link = new URL('/account?view=sent', origin);
    link.hash = new URLSearchParams({token}).toString();
    await transport.sendMail({
      from: env.DREAM_EMAIL_FROM, to: address, subject: 'Sign in to your Dream Journal',
      text: 'Open this link in the same browser within 15 minutes.\n\n' + link.href,
      disableFileAccess: true, disableUrlAccess: true,
    });
  };
}
