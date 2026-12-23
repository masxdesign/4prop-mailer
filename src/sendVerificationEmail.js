import { getBranding } from "./branding.js"
import { renderEmail } from "./renderEmail.js"
import { sendEmail } from "./mailer.js"
import { verifyEmail } from "./templates/verifyEmail.js"
import { verifyEmailCode } from "./templates/verifyEmailCode.js"
import { formatEmailLogRecipient, resolveSandboxMode } from "./sandboxDelivery.js"

/**
 * Build a verification URL the user clicks. advertiserId is required — every
 * verify email is sent in the context of one advertiser.
 *
 *   - Advertiser-branded (custom hostname or subdomain_slug set):
 *       https://<advertiser-host>/auth/verify-email?token=...
 *     The advertiser is resolved from the request hostname when the user
 *     lands on the page — no id-in-path needed.
 *
 *   - Generic (no advertiser-specific host configured for this row):
 *       https://property.pub/<advertiserId>/auth/verify-email?token=...
 *     The advertiser is resolved from the path segment.
 */
function buildVerifyUrl(branding, plainToken, advertiserId) {
    if (advertiserId == null) {
        throw new Error("sendVerificationEmail: advertiserId is required")
    }
    const base = (branding.baseUrl || "").replace(/\/$/, "")
    const pathPrefix = branding.advertiserBranded ? "" : `/${advertiserId}`
    return `${base}${pathPrefix}/auth/verify-email?token=${encodeURIComponent(plainToken)}`
}

/**
 * Render and send the email-verification message. Used by:
 *   - POST /api/auth/register             (initial verification)
 *   - POST /api/auth/resend-verification  (manual resend)
 *
 * @param {object} opts
 * @param {object} opts.abasePool
 * @param {{ id: number|string, email: string, firstname?: string, displayName?: string }} opts.user
 * @param {string} opts.plainToken
 * @param {number} opts.advertiserId
 * @param {number} [opts.expiresInH=24]
 * @param {object} [opts.branding]  Already resolved by the app (an external site's links); else looked up
 * @param {object} [opts.delivery]  Sandbox delivery policy — see sandboxDelivery.js
 */
export async function sendVerificationEmail({
    abasePool,
    user,
    plainToken,
    advertiserId,
    expiresInH = 24,
    delivery = {},
    branding: givenBranding = null,
}) {
    if (!user?.email) throw new Error("sendVerificationEmail: user.email is required")
    if (!plainToken)  throw new Error("sendVerificationEmail: plainToken is required")
    if (advertiserId == null) throw new Error("sendVerificationEmail: advertiserId is required")

    const branding = givenBranding ?? await getBranding(abasePool, advertiserId)
    const verifyUrl = buildVerifyUrl(branding, plainToken, advertiserId)

    const { subject, html, text, from } = await renderEmail({
        branding,
        templateFn: verifyEmail,
        data: {
            verifyUrl,
            // Their display name (Account > Personal details) replaces the name when set.
            firstname: user.displayName || user.firstname || null,
            expiresInH,
        },
    })

    const sandbox = resolveSandboxMode(branding)
    const logTo = formatEmailLogRecipient({ intendedTo: user.email, sandbox, delivery })
    console.log(`[verifyEmail] Sending to=${logTo} subject="${subject}" advertiserId=${advertiserId} branding.sandbox=${branding.sandbox}`)

    const result = await sendEmail({ to: user.email, from, subject, html, text, sandbox, delivery })
    console.log(`[verifyEmail] SES accepted MessageId=${result?.MessageId}`)
    return result
}

/**
 * The same, with a 6-digit code to type instead of a link: people who sign in through a
 * client's own website (property-pub features/externalSite/emailCodes.js). The code is
 * never logged.
 *
 * @param {object} opts
 * @param {object} opts.branding  Already resolved by the app
 * @param {{ email: string, displayName?: string }} opts.user
 * @param {string} opts.code
 * @param {number} opts.expiresInMinutes
 * @param {object} [opts.delivery]  Sandbox delivery policy, see sandboxDelivery.js
 */
export async function sendVerificationCodeEmail({ branding, user, code, expiresInMinutes, delivery = {} }) {
    if (!user?.email) throw new Error("sendVerificationCodeEmail: user.email is required")
    if (!code) throw new Error("sendVerificationCodeEmail: code is required")

    const { subject, html, text, from } = await renderEmail({
        branding,
        templateFn: verifyEmailCode,
        data: { code, firstname: user.displayName || null, expiresInMinutes },
    })
    const sandbox = resolveSandboxMode(branding)
    const logTo = formatEmailLogRecipient({ intendedTo: user.email, sandbox, delivery })
    console.log(`[verifyEmailCode] Sending to=${logTo} subject="${subject}"`)

    const result = await sendEmail({ to: user.email, from, subject, html, text, sandbox, delivery })
    console.log(`[verifyEmailCode] SES accepted MessageId=${result?.MessageId}`)
    return result
}
