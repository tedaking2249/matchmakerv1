// Automated MatchMaker emails. Each returns { subject, text, html }.

const escapeHtml = (s) =>
  String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

const layout = (inner) => `
<div style="background:#f6f1fb;padding:32px 12px;font-family:Arial,Helvetica,sans-serif">
  <div style="max-width:480px;margin:auto;background:#ffffff;border-radius:16px;padding:32px 28px;color:#333">
    <div style="font-size:22px;font-weight:bold;color:#7209b7;margin-bottom:20px">💜 MatchMaker</div>
    ${inner}
    <p style="margin-top:28px;color:#555">— The MatchMaker Team</p>
  </div>
</div>`;

// -- Registration verification code ------------------------------------------
exports.otpEmail = (code, minutes = 10) => ({
  subject: 'Your MatchMaker Verification Code',
  text:
`Welcome to MatchMaker! 🎉

Use the verification code below to complete your registration:

${code}

This code will expire in ${minutes} minutes. Please do not share it with anyone.

If you didn’t create a MatchMaker account, you can safely ignore this email.

— The MatchMaker Team`,
  html: layout(`
    <p style="font-size:18px;margin:0 0 12px">Welcome to MatchMaker! 🎉</p>
    <p>Use the verification code below to complete your registration:</p>
    <div style="font-size:34px;font-weight:bold;letter-spacing:10px;text-align:center;color:#7209b7;
                background:#f3e8fb;border-radius:12px;padding:16px 0;margin:20px 0">${escapeHtml(code)}</div>
    <p>This code will expire in ${minutes} minutes. Please do not share it with anyone.</p>
    <p style="color:#888;font-size:13px">If you didn’t create a MatchMaker account, you can safely ignore this email.</p>`),
});

// -- Forgotten password reset ------------------------------------------------
exports.passwordResetEmail = (name, link, minutes = 30) => ({
  subject: 'Reset Your MatchMaker Password',
  text:
`Hi ${name},

We received a request to reset the password for your MatchMaker account.

Use the link below to choose a new password:

${link}

This link will expire in ${minutes} minutes and can only be used once.

If you didn’t request a password reset, you can safely ignore this email. Your password will stay the same.

— The MatchMaker Team`,
  html: layout(`
    <p style="font-size:18px;margin:0 0 12px">Hi ${escapeHtml(name)},</p>
    <p>We received a request to reset the password for your MatchMaker account.</p>
    <p>Click the button below to choose a new password:</p>
    <p style="text-align:center;margin:24px 0">
      <a href="${escapeHtml(link)}" style="display:inline-block;background:#a349a4;color:#ffffff;padding:13px 26px;
         border-radius:10px;text-decoration:none;font-weight:bold">Reset Password</a>
    </p>
    <p>This link will expire in ${minutes} minutes and can only be used once.</p>
    <p style="color:#888;font-size:13px">If you didn’t request a password reset, you can safely ignore this email. Your password will stay the same.</p>
    <p style="color:#aaa;font-size:12px;word-break:break-all">Button not working? Copy this link: ${escapeHtml(link)}</p>`),
});
