/**
 * "Your code to confirm your email": the code is typed on the site they are signed in to.
 * Signature matches the templateFn contract used by renderEmail().
 *
 * The subject never holds the code (it is logged, and shows on a locked phone), and the
 * text says not to pass it on: someone else may have typed this address on that site.
 *
 * Expected `data`: { code, firstname?, expiresInMinutes }
 */
export function verifyEmailCode({ branding, data }) {
    const { code, firstname, expiresInMinutes } = data
    const siteName = branding.siteName
    const greeting = firstname ? `Hi ${firstname}` : "Hi"
    const subject = `Your code to confirm your email for ${siteName}`

    const bodyHtml = `
<h2 style="margin:0 0 16px;font-size:20px;font-weight:700;color:#111;">Confirm your email</h2>

<p style="margin:0 0 12px;font-size:14px;color:#374151;">${escHtml(greeting)}</p>

<p style="margin:0 0 16px;font-size:14px;color:#374151;line-height:1.5;">
  Type this code on ${escHtml(siteName)} to confirm your email address. You can then send enquiries to agents.
</p>

<p style="margin:24px 0;text-align:center;font-size:32px;font-weight:700;letter-spacing:8px;color:#111;">${escHtml(code)}</p>

<p style="margin:16px 0 0;font-size:13px;color:#6b7280;line-height:1.5;">
  It works for ${Number(expiresInMinutes)} minutes. If you didn't ask for it, ignore this email and
  don't give the code to anyone: someone may have typed your address by mistake.
</p>
`

    const bodyText = [
        greeting,
        "",
        `Type this code on ${siteName} to confirm your email address. You can then send enquiries to agents.`,
        "",
        code,
        "",
        `It works for ${Number(expiresInMinutes)} minutes.`,
        "If you didn't ask for it, ignore this email and don't give the code to anyone: someone may have typed your address by mistake.",
    ].join("\n")

    return { subject, bodyHtml, bodyText }
}

function escHtml(str) {
    return String(str ?? "")
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;")
}
