const nodemailer = require('nodemailer');

// One shared Gmail (SMTP) sender for every automated email.
// Needs SMTP_USER and SMTP_PASS (a Gmail App Password) in the environment.
let transporter;

const getTransporter = () => {
  if (!process.env.SMTP_USER || !process.env.SMTP_PASS) {
    throw new Error('SMTP_USER / SMTP_PASS are not set');
  }
  const port = Number(process.env.SMTP_PORT) || 465;
  return (transporter ||= nodemailer.createTransport({
    host: process.env.SMTP_HOST || 'smtp.gmail.com',
    port,
    secure: port === 465,
    auth: { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS },
  }));
};

// sendMail({ to, subject, text, html })
exports.sendMail = (message) =>
  getTransporter().sendMail({
    from: process.env.SMTP_FROM || `MatchMaker <${process.env.SMTP_USER}>`,
    ...message,
  });
