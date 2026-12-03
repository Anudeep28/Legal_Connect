// NOTE: These policies are drafted for production use on the Consult with Lawyer platform.
// Have them reviewed by qualified legal counsel for your specific business entity
// before going live. Update the company name, address, and contact details below.

export type PolicyReviewStatus = 'approved' | 'pending-review';

export type PolicyRevision = {
  revisionId: string;
  effectiveDate: string;
  reviewStatus: PolicyReviewStatus;
  requiresAcknowledgement?: boolean;
  reviewedFingerprint?: string;
  content: string;
};

// Treat each entry as an immutable published revision. To change wording, append
// a new entry with a new revisionId and effectiveDate; never overwrite an older
// revision. New revisions must start as pending-review until counsel reviews them.
// A reviewed fingerprint prevents edited wording from inheriting an old approval.
export function policyTextFingerprint(content: string): string {
  let hash = 0xcbf29ce484222325n;
  for (const byte of new TextEncoder().encode(content)) {
    hash ^= BigInt(byte);
    hash = BigInt.asUintN(64, hash * 0x100000001b3n);
  }
  return hash.toString(16).padStart(16, '0');
}

export const policyRevisionHistory: Record<string, PolicyRevision[]> = {
  terms: [{
    revisionId: 'terms-2026-11-17',
    effectiveDate: '2026-11-17',
    reviewStatus: 'approved',
    reviewedFingerprint: 'b79d71163c4d7050',
    content: `TERMS OF SERVICE

Last updated: 17 November 2026

These Terms of Service ("Terms") govern your use of the Consult with Lawyer platform ("Platform"), operated by Eneru Technologies ("Company", "we", "us"). By creating an account or using any part of the Platform you agree to be bound by these Terms. If you do not agree, do not use the Platform.

1. DEFINITIONS

"Client" means an individual who registers on the Platform to consult lawyers or receive legal documents.
"Lawyer" means a legal practitioner enrolled with a State Bar Council under the Advocates Act, 1961, who registers on the Platform to offer consultations.
"Consultation" means a time-bound chat or video-call session booked through the Platform between a Client and a Lawyer.
"Document" means any legal draft, template, or file created, generated, or delivered through the Platform.

2. ELIGIBILITY

You must be at least 18 years of age and legally competent to enter into a contract under the Indian Contract Act, 1872. Lawyers must hold a valid enrolment with a State Bar Council and must not be under suspension or debarment.

3. ACCOUNTS AND VERIFICATION

3.1. You must provide accurate information during registration. We verify Lawyer credentials (Bar Council enrolment number) before publishing their profile.
3.2. You are responsible for maintaining the confidentiality of your login credentials. Notify us immediately if you suspect unauthorized access.
3.3. We may suspend or deactivate accounts that provide false information or violate these Terms.

4. PLATFORM SERVICES

4.1. Consult with Lawyer provides: (a) optional AI-powered speech-to-text transcription for legal document creation; (b) pre-built Indian legal document templates; (c) a marketplace connecting Clients with verified Lawyers for paid consultations; (d) AI-assisted document drafting from consultation transcripts; and (e) when enabled, an optional call-recording and transcription workflow subject to the separate consent requirements in these Terms and the Privacy Policy.
4.2. The Platform is a technology intermediary. We do not practise law and do not provide legal advice.
4.3. AI-generated content (transcriptions, drafts, translations) is assistive only. Lawyers are responsible for reviewing, editing, and verifying all documents before use.

5. CONSULTATIONS

5.1. Consultations are private sessions between a Client and a Lawyer. The Company is not a party to any professional engagement arising from a consultation.
5.2. Whether a consultation gives rise to an advocate-client relationship is determined solely by the applicable provisions of the Advocates Act, 1961, and Bar Council of India Rules. The Platform does not create such a relationship by itself.
5.3. Lawyers set their own fees. The total fee (including any document add-on) is displayed before booking and processed via Razorpay.
5.4. Saving a request does not charge you or confirm an appointment. Paid consultation checkout remains closed until Razorpay verification and qualified-counsel approval of the current policies and contact details are recorded. Once checkout is enabled, a real lawyer can accept only after payment is captured and verified by the server. Illustrative profiles cannot accept payments. Calling and recording features are available only when enabled by the Company.
5.5. Call recording is optional and is not a condition of booking or joining a consultation. If the recording feature is enabled, recording starts only after both the Client and Lawyer give separate, affirmative consent for that consultation. If either participant declines, the call may proceed without recording. A participant may withdraw consent during a call; the recording must then stop, and any unprocessed audio is not used to create a transcript. A transcript may be created from the recording and is initially private to the assigned Lawyer. The Client receives a document only if the Lawyer reviews and explicitly publishes it. Do not include information in a recorded call that you do not want processed for transcription.

6. PAYMENTS AND SUBSCRIPTION

6.1. Paid consultation checkout opens only after both Razorpay verification and qualified-counsel approval of the current policies and contact details are recorded. Lawyer document-plan checkout opens only after Razorpay verification. Payments are processed through Razorpay in Indian Rupees (INR). Adding credentials does not by itself enable checkout. Test-mode payments are labelled and do not transfer real funds.
6.2. Document plans for lawyer accounts: (a) a 2-day trial from account creation; (b) one document credit at ₹10; (c) ₹499 for 30 days of unlimited new documents. A duplicate counts as a new document. Editing and exporting existing documents does not consume credits and remains available after expiry. AI service availability and any separate usage charges are not a guarantee of unlimited AI use.
6.3. These are one-time purchases, not automatically recurring subscriptions. Payment does not replace lawyer acceptance or establish a professional engagement by itself.
6.4. All prices are inclusive of applicable taxes unless otherwise stated.
6.5. See the Refund & Cancellation Policy for cancellation and refund terms.

7. INTELLECTUAL PROPERTY

7.1. The Platform, its software, design, and branding are the intellectual property of the Company.
7.2. Clients retain rights to their legal content, including supplied facts, consultation content, call recordings and transcripts, and documents created for or delivered to them, subject to applicable law and third-party rights. The Company does not acquire ownership of client legal content. You grant a limited licence to store, process and transmit content solely to provide the requested service, including recording and transcription only when both consultation participants have opted in. Private consultation content is available only to the participants and authorized administrators as needed to administer the service; private lawyer workspace drafts remain accessible only to their account owner. Published templates and the Platform software remain separate from client content.
7.3. Templates provided on the Platform may be used for your legal practice but may not be redistributed or resold.

8. PROHIBITED CONDUCT

You shall not: (a) use the Platform for any unlawful purpose; (b) upload malicious code; (c) impersonate another person or entity; (d) scrape, harvest, or bulk-download Platform content; (e) circumvent payment mechanisms; (f) use AI-generated documents without professional review where court filing or regulatory compliance is involved.

9. LIMITATION OF LIABILITY

9.1. The Platform is provided "as is". To the maximum extent permitted by law, the Company disclaims all warranties, express or implied.
9.2. The Company shall not be liable for: (a) the quality, accuracy, or outcome of legal advice provided by Lawyers; (b) errors in AI-generated transcriptions, drafts, or translations; (c) any indirect, incidental, or consequential damages arising from use of the Platform.
9.3. Our aggregate liability for any claim shall not exceed the amount paid by you to the Company in the 12 months preceding the claim.

10. INDEMNIFICATION

You agree to indemnify the Company against claims, damages, and expenses arising from: (a) your violation of these Terms; (b) your use of documents generated through the Platform; (c) any dispute between a Client and a Lawyer.

11. TERMINATION

11.1. You may delete your account at any time by contacting support.
11.2. We may suspend or terminate accounts for violation of these Terms, with notice where practicable.
11.3. Upon termination, your right to access the Platform ceases. Documents already exported remain with you.

12. GOVERNING LAW AND DISPUTE RESOLUTION

12.1. These Terms are governed by the laws of India.
12.2. Any dispute shall first be attempted to be resolved through mediation. If mediation fails, disputes shall be subject to the exclusive jurisdiction of the courts at New Delhi, India.

13. CHANGES TO TERMS

We may update these Terms from time to time. Material changes will be notified via email or in-app notice. Continued use after the effective date constitutes acceptance.

14. CONTACT

For questions about these Terms, contact us at support@consultwithlawyer.in.`,
  }, {
    revisionId: 'terms-2026-11-29',
    effectiveDate: '2026-11-29',
    reviewStatus: 'pending-review',
    content: `TERMS OF SERVICE

Last updated: 29 November 2026

These Terms of Service ("Terms") govern your use of the Consult with Lawyer platform ("Platform"), operated by Eneru Technologies ("Company", "we", "us"). By creating an account or using any part of the Platform you agree to be bound by these Terms. If you do not agree, do not use the Platform.

1. DEFINITIONS

"Client" means an individual who registers on the Platform to consult lawyers or receive legal documents.
"Lawyer" means a legal practitioner enrolled with a State Bar Council under the Advocates Act, 1961, who registers on the Platform to offer consultations.
"Consultation" means a time-bound chat or video-call session booked through the Platform between a Client and a Lawyer.
"Document" means any legal draft, template, or file created, generated, or delivered through the Platform.

2. ELIGIBILITY

You must be at least 18 years of age and legally competent to enter into a contract under the Indian Contract Act, 1872. Lawyers must hold a valid enrolment with a State Bar Council and must not be under suspension or debarment.

3. ACCOUNTS AND VERIFICATION

3.1. You must provide accurate information during registration. We verify Lawyer credentials (Bar Council enrolment number) before publishing their profile.
3.2. You are responsible for maintaining the confidentiality of your login credentials. Notify us immediately if you suspect unauthorized access.
3.3. We may suspend or deactivate accounts that provide false information or violate these Terms.

4. PLATFORM SERVICES

4.1. Consult with Lawyer provides: (a) optional AI-powered speech-to-text transcription for legal document creation; (b) pre-built Indian legal document templates; (c) a marketplace connecting Clients with verified Lawyers for paid consultations; (d) AI-assisted document drafting from consultation transcripts; and (e) when enabled, an optional call-recording and transcription workflow subject to the separate consent requirements in these Terms and the Privacy Policy.
4.2. The Platform is a technology intermediary. We do not practise law and do not provide legal advice.
4.3. AI-generated content (transcriptions, drafts, translations) is assistive only. Lawyers are responsible for reviewing, editing, and verifying all documents before use.

5. CONSULTATIONS

5.1. Consultations are private sessions between a Client and a Lawyer. The Company is not a party to any professional engagement arising from a consultation.
5.2. Whether a consultation gives rise to an advocate-client relationship is determined solely by the applicable provisions of the Advocates Act, 1961, and Bar Council of India Rules. The Platform does not create such a relationship by itself.
5.3. Lawyers set their own fees. The total fee (including any document add-on) is displayed before booking and processed via Razorpay.
5.4. Saving a request does not charge you or confirm an appointment. Paid consultation checkout remains closed until Razorpay verification and qualified-counsel approval of the current policies and contact details are recorded. Once checkout is enabled, a real lawyer can accept only after payment is captured and verified by the server. Illustrative profiles cannot accept payments. Calling and recording features are available only when enabled by the Company.
5.5. A consultation may use live camera video and audio. Optional call recording is not a condition of booking or joining. If recording is enabled, it starts only after both the Client and Lawyer give separate, affirmative consent for that consultation. Twilio carries the live video and audio, but the app's recording rules save audio tracks only and exclude video tracks. If either participant declines, the call may proceed without recording. A participant may withdraw consent during a call; recording must then stop, and unprocessed audio is not used to create a transcript. A transcript may be created from recorded audio and is initially private to the assigned Lawyer. The Client receives a document only if the Lawyer reviews and explicitly publishes it. Do not include information in a recorded call that you do not want processed for transcription.

6. PAYMENTS AND SUBSCRIPTION

6.1. Paid consultation checkout opens only after both Razorpay verification and qualified-counsel approval of the current policies and contact details are recorded. Lawyer document-plan checkout opens only after Razorpay verification. Payments are processed through Razorpay in Indian Rupees (INR). Adding credentials does not by itself enable checkout. Test-mode payments are labelled and do not transfer real funds.
6.2. Document plans for lawyer accounts: (a) a 2-day trial from account creation; (b) one document credit at ₹10; (c) ₹499 for 30 days of unlimited new documents. A duplicate counts as a new document. Editing and exporting existing documents does not consume credits and remains available after expiry. AI service availability and any separate usage charges are not a guarantee of unlimited AI use.
6.3. These are one-time purchases, not automatically recurring subscriptions. Payment does not replace lawyer acceptance or establish a professional engagement by itself.
6.4. All prices are inclusive of applicable taxes unless otherwise stated.
6.5. See the Refund & Cancellation Policy for cancellation and refund terms.

7. INTELLECTUAL PROPERTY

7.1. The Platform, its software, design, and branding are the intellectual property of the Company.
7.2. Clients retain rights to their legal content, including supplied facts, consultation content, call recordings and transcripts, and documents created for or delivered to them, subject to applicable law and third-party rights. The Company does not acquire ownership of client legal content. You grant a limited licence to store, process and transmit content solely to provide the requested service, including recording and transcription only when both consultation participants have opted in. Private consultation content is available only to the participants and authorized administrators as needed to administer the service; private lawyer workspace drafts remain accessible only to their account owner. Published templates and the Platform software remain separate from client content.
7.3. Templates provided on the Platform may be used for your legal practice but may not be redistributed or resold.

8. PROHIBITED CONDUCT

You shall not: (a) use the Platform for any unlawful purpose; (b) upload malicious code; (c) impersonate another person or entity; (d) scrape, harvest, or bulk-download Platform content; (e) circumvent payment mechanisms; (f) use AI-generated documents without professional review where court filing or regulatory compliance is involved.

9. LIMITATION OF LIABILITY

9.1. The Platform is provided "as is". To the maximum extent permitted by law, the Company disclaims all warranties, express or implied.
9.2. The Company shall not be liable for: (a) the quality, accuracy, or outcome of legal advice provided by Lawyers; (b) errors in AI-generated transcriptions, drafts, or translations; (c) any indirect, incidental, or consequential damages arising from use of the Platform.
9.3. Our aggregate liability for any claim shall not exceed the amount paid by you to the Company in the 12 months preceding the claim.

10. INDEMNIFICATION

You agree to indemnify the Company against claims, damages, and expenses arising from: (a) your violation of these Terms; (b) your use of documents generated through the Platform; (c) any dispute between a Client and a Lawyer.

11. TERMINATION

11.1. You may delete your account at any time by contacting support.
11.2. We may suspend or terminate accounts for violation of these Terms, with notice where practicable.
11.3. Upon termination, your right to access the Platform ceases. Documents already exported remain with you.

12. GOVERNING LAW AND DISPUTE RESOLUTION

12.1. These Terms are governed by the laws of India.
12.2. Any dispute shall first be attempted to be resolved through mediation. If mediation fails, disputes shall be subject to the exclusive jurisdiction of the courts at New Delhi, India.

13. CHANGES TO TERMS

We may update these Terms from time to time. Material changes will be notified via email or in-app notice. Continued use after the effective date constitutes acceptance.

14. CONTACT

For questions about these Terms, contact us at support@consultwithlawyer.in.`,
  }],

  privacy: [{
    revisionId: 'privacy-2026-11-17',
    effectiveDate: '2026-11-17',
    reviewStatus: 'approved',
    reviewedFingerprint: 'ca79c139cf7677a1',
    content: `PRIVACY POLICY

Last updated: 17 November 2026

This Privacy Policy explains how Eneru Technologies ("Company", "we", "us") collects, uses, stores, and protects your personal data when you use the Consult with Lawyer platform ("Platform"). This policy is drafted in accordance with the Digital Personal Data Protection Act, 2023 ("DPDP Act"), the Information Technology Act, 2000, and the Information Technology (Reasonable Security Practices and Procedures and Sensitive Personal Data or Information) Rules, 2011.

1. DATA FIDUCIARY

The Company acts as a Data Fiduciary under the DPDP Act. Our contact details:
Email: privacy@consultwithlawyer.in
Address: Amanora Park Town, Amanora Gold Tower, Tower 42, Flat 1012, Hadapsar, Pune 411028

2. PERSONAL DATA WE COLLECT

2.1. Information you provide:
- Account details: name, email address, and, if you choose optional phone verification when it is available, your verified mobile number. Clerk handles sign-in credentials; this Platform does not store account passwords.
- Lawyer credentials: Bar Council name, enrolment number, practice areas, experience, fee, professional biography
- Consultation content: topics, booking notes, chat messages, discussion summaries or transcripts entered by a user, and documents you create, edit, or receive
- Dictation audio: audio you choose to record in your browser is sent to the Platform for transcription. It is processed for that request and is not intentionally retained by the Platform as an audio recording. When audio conversion is needed, temporary server files are removed after conversion. The resulting transcript may be saved in a document if you choose to use or save it.
- Call recording and transcription data (only when that feature is enabled and both participants consent): audio tracks from the consultation call, the resulting transcript, and records of each participant's consent or withdrawal. Recording is disabled by default. Transcription is performed by ElevenLabs through a Replit-managed connector; the assigned Lawyer can edit the transcript, which remains private unless used in a document the Lawyer explicitly publishes.
- Documents: legal documents you create, edit, or receive
- Payment details: the Platform stores order and transaction references. If checkout is enabled, Razorpay handles payment credentials; the Platform does not intentionally store card or bank numbers.

2.2. Information collected automatically:
- Operational request information, such as request identifiers, methods, paths, and response status, used to operate and troubleshoot the service. Page-view and advertising analytics are not configured in the current application.

3. PURPOSE OF PROCESSING

We process your personal data for the following purposes under the DPDP Act:
- To provide, maintain, and improve the Platform
- To authenticate accounts through Clerk and maintain the corresponding Platform account
- To verify Lawyer credentials and manage account approvals
- To process payments through Razorpay if checkout is enabled
- To create in-app notifications and reminders 24 hours and 10 minutes before confirmed, paid consultations. A 24-hour reminder is created only when the booking is confirmed in time. Email and browser push are optional and require both user opt-in and service configuration; provider acceptance does not guarantee arrival. No SMS appointment reminders are sent.
- To provide optional Twilio phone verification or audio calls when those features are enabled
- If call recording is enabled, to record and transcribe a consultation only after both participants have separately consented for that call; if either declines or withdraws consent, recording will not start or will be stopped
- To generate AI-assisted document drafts and translations from text you submit, using DeepSeek when configured
- To transcribe dictation audio you submit, using ElevenLabs through a Replit-managed connector when configured
- To respond to support requests
- To comply with legal obligations

4. CONSENT

4.1. By creating an account, you provide consent for the processing described in this policy.
4.2. You may withdraw consent at any time by contacting us at privacy@consultwithlawyer.in. Withdrawal does not affect the lawfulness of processing done before withdrawal.
4.3. Certain processing is necessary for performing the contract (providing the service) and cannot be opted out of while using the Platform.
4.4. Call recording requires a separate affirmative choice from both the Client and Lawyer for each consultation. Consent to use the Platform or join an audio call is not consent to record it. If either participant declines, the call can continue without recording. Either participant may withdraw consent during the call; recording will be stopped and the call may continue without recording if technically available. The consent choice and its time may be retained to document the choice and operate the service.

5. DATA SHARING

5.1. With Lawyers/Clients: Consultation details, chat messages, and deliverables are shared between the parties to a consultation as necessary to provide the service.
5.2. Payment processor: Paid consultation checkout remains disabled until Razorpay verification and qualified-counsel approval of the current policies and contact details are recorded. If enabled, Razorpay processes payments; its public buyer privacy notice is at https://razorpay.com/buyer-privacy-notice. That notice describes sharing with affiliates and service providers but does not establish the region or a service-specific retention period for this Platform's payment flow. The Platform stores order and transaction references, not card or bank numbers. We will verify the applicable Razorpay terms and settings before enabling checkout.
5.3. AI services: When configured and used, text you submit for drafting or translation is sent to DeepSeek. DeepSeek's general Privacy Policy says it processes and stores personal data in the People's Republic of China, may use personal data to improve and train its technology, and retains information based on account status, purpose, and legal or business needs. Its Open Platform Terms say the submitter retains any rights in submitted Inputs and DeepSeek assigns rights in Outputs, but do not establish API-specific storage locations, retention periods, or a no-training commitment. It is not clear that the general Privacy Policy's statements apply in the same way to API requests; therefore, do not assume that API inputs are excluded from model improvement or promptly deleted. See https://cdn.deepseek.com/policies/en-US/deepseek-privacy-policy.html and https://cdn.deepseek.com/policies/en-US/deepseek-open-platform-terms-of-service.html.

Dictation audio you submit is sent to ElevenLabs through a Replit-managed connector for transcription. ElevenLabs says standard customer data is stored in the United States; Enterprise customers can use isolated storage locations in the United States, European Union, India, or Singapore, but processing may still occur outside a selected location. Its Speech-to-Text API enables logging by default; zero-retention mode is an Enterprise feature, and this Platform's request does not select it. ElevenLabs' Terms grant a broad license to use Content to provide and improve services and develop new services and products. They provide an account-level opt-out for future use after the request is processed; that does not undo earlier use. The connected account's applicable terms and opt-out setting have not been confirmed. Its Privacy Policy describes retention as necessary for service and legal purposes and says voice data it generates is not kept longer than three years after the last interaction, subject to exceptions. These published terms do not establish a specific deletion period for this Platform's audio requests. See https://elevenlabs.io/docs/overview/administration/data-residency, https://elevenlabs.io/docs/api-reference/speech-to-text/convert, https://elevenlabs.io/terms-of-use, and https://elevenlabs.io/privacy-policy.

The Platform does not send all consultation content to an AI service automatically. The Replit connector acts as an intermediary for ElevenLabs requests; the public connector information reviewed does not establish the request-content processing location or retention period. See https://docs.replit.com/features/integrations/overview. We do not promise that any AI provider uses submitted content only on our instructions, that provider logging or model improvement is disabled, or that a particular region or deletion period applies.
5.4. Authentication: Clerk provides account sign-in and manages sign-in credentials. The Platform receives account identifiers and verified account information needed to operate your Platform account; it does not store your account password. Clerk's published Data Processing Addendum says it processes Customer Personal Data to provide the services under the agreement, while it may process account information as a separate controller for account administration and permitted service operations. It allows processing wherever Clerk or its subprocessors maintain facilities and provides for deletion of remaining Customer Personal Data within 90 days after the applicable agreement ends. This is not a per-record retention schedule, and the region and specific agreement applicable to this Platform's Clerk tenant have not been confirmed. See https://clerk.com/legal/dpa.
5.5. Optional communications and call recording: If enabled, Twilio may process your phone number for verification, carry audio-call traffic, and store call audio tracks when both participants consent to recording. If call recording is enabled, ElevenLabs may process those audio tracks to produce a transcript. The transcript is not sent to DeepSeek automatically; a Lawyer must separately request AI drafting from consultation content. Resend may process your email address for opted-in email notifications. Browser push uses the applicable browser/push service. These services are not enabled merely because an account exists. Provider locations, terms, and retention depend on the actual configuration and must be checked before activation. No SMS appointment reminders are sent.
5.6. We do not sell your personal data. We do not share personal data for advertising purposes.
5.7. We may disclose data if required by law, court order, or regulatory authority.

6. DATA STORAGE AND SECURITY

6.1. Platform account and service records are stored in the Platform database. Clerk manages sign-in credentials; this Platform does not store account passwords.
6.2. We implement reasonable security practices as required under the IT Act, 2000, and the IT Rules, 2011.
6.3. We use role-based access controls. Admin actions are logged in an audit trail.
6.4. Despite our measures, no electronic transmission or storage is 100% secure. You use the Platform at your own risk.

7. DATA RETENTION

7.1. Account data: retained while your account is active, and for up to 3 years after deletion for legal compliance.
7.2. Consultation transcripts and chat messages: retained for 1 year after the consultation, or longer if required by any pending legal proceeding.
7.3. Call recordings, if the feature is enabled: the Platform requests deletion from Twilio after transcription succeeds. If transcription fails, it retries up to three times and then requests deletion; failed deletion requests are retried by the Platform. The Platform does not store the raw call audio in its database. Twilio may retain provider-side backups or records under its terms, so deletion from the active media resource does not guarantee immediate removal of every provider copy. Call recording is disabled by default and must not be enabled until the configured provider terms and applicable legal requirements have been reviewed.
For unprocessed call audio, the Platform also requests deletion once the recording session is 24 hours old. A background check reconciles completed rooms with Twilio to recover missed recording callbacks. These requests depend on the Platform and provider being available; failed requests are retried rather than treated as confirmed deletion.
7.4. Payment records: retained for 8 years as required under the Income Tax Act, 1961, and GST regulations.
7.5. Documents: retained while your account is active. Exported documents remain with you.

8. YOUR RIGHTS UNDER THE DPDP ACT

As a Data Principal, you have the right to:
- Access a summary of your personal data and processing activities
- Correct inaccurate or incomplete personal data
- Erase personal data that is no longer necessary (subject to legal retention requirements)
- Nominate another individual to exercise your rights in case of death or incapacity
- Grievance redressal (see Section 11 below)

To exercise these rights, email privacy@consultwithlawyer.in with your registered email address.

9. CHILDREN'S DATA

The Platform is intended for users aged 18 and above. We do not knowingly collect data from children. If we become aware that a minor has provided personal data, we will delete it promptly.

10. CROSS-BORDER DATA TRANSFER

The providers' published materials indicate that data may be processed outside India. DeepSeek's general Privacy Policy identifies the People's Republic of China for processing and storage; ElevenLabs identifies the United States as its standard storage location and offers separately configured Enterprise locations, with possible processing outside a selected location; Clerk's Data Processing Addendum permits processing wherever it or its subprocessors maintain facilities. These general statements do not confirm the region, account settings, agreement, or full processing path used for this Platform. ElevenLabs requests also pass through a Replit-managed connector, and the public connector information reviewed does not specify the processing region or request-content retention.

Razorpay checkout, Twilio communications and call recordings, Resend email, and browser push are conditional services. Their regions and retention terms must be checked against the actual configuration and applicable provider terms before they are enabled; this policy does not claim a particular region or provider retention period for them. Provider locations and terms can change. Where applicable, transfers will comply with requirements under the DPDP Act and rules notified under it. Qualified legal counsel must confirm the applicable transfer basis, notices, and safeguards before sensitive client matter data is sent to these providers or paid legal engagements are accepted.

11. GRIEVANCE OFFICER

In accordance with the IT Rules, 2011, and the DPDP Act, 2023, our Grievance Officer is:
Name: Bhagyashree Patil
Email: privacy@consultwithlawyer.in
Response time: We will acknowledge your grievance within 48 hours and resolve it within 30 days.

12. CHANGES TO THIS POLICY

We may update this Privacy Policy to reflect changes in law or our practices. Material changes will be notified via email or in-app notice at least 14 days before they take effect.

13. CONTACT

For privacy-related queries: privacy@consultwithlawyer.in`,
  }, {
    revisionId: 'privacy-2026-11-29',
    effectiveDate: '2026-11-29',
    reviewStatus: 'pending-review',
    content: `PRIVACY POLICY

Last updated: 29 November 2026

This Privacy Policy explains how Eneru Technologies ("Company", "we", "us") collects, uses, stores, and protects your personal data when you use the Consult with Lawyer platform ("Platform"). This policy is drafted in accordance with the Digital Personal Data Protection Act, 2023 ("DPDP Act"), the Information Technology Act, 2000, and the Information Technology (Reasonable Security Practices and Procedures and Sensitive Personal Data or Information) Rules, 2011.

1. DATA FIDUCIARY

The Company acts as a Data Fiduciary under the DPDP Act. Our contact details:
Email: privacy@consultwithlawyer.in
Address: Amanora Park Town, Amanora Gold Tower, Tower 42, Flat 1012, Hadapsar, Pune 411028

2. PERSONAL DATA WE COLLECT

2.1. Information you provide:
- Account details: name, email address, and, if you choose optional phone verification when it is available, your verified mobile number. Clerk handles sign-in credentials; this Platform does not store account passwords.
- Lawyer credentials: Bar Council name, enrolment number, practice areas, experience, fee, professional biography
- Consultation content: topics, booking notes, chat messages, discussion summaries or transcripts entered by a user, and documents you create, edit, or receive
- Dictation audio: audio you choose to record in your browser is sent to the Platform for transcription. It is processed for that request and is not intentionally retained by the Platform as an audio recording. When audio conversion is needed, temporary server files are removed after conversion. The resulting transcript may be saved in a document if you choose to use or save it.
- Call recording and transcription data (only when that feature is enabled and both participants consent): audio tracks from the consultation call, the resulting transcript, and records of each participant's consent or withdrawal. Live camera video may be transmitted through Twilio for the call, but video tracks are excluded from the app's recordings. Recording is disabled by default. Transcription is performed by ElevenLabs through a Replit-managed connector; the assigned Lawyer can edit the transcript, which remains private unless used in a document the Lawyer explicitly publishes.
- Documents: legal documents you create, edit, or receive
- Payment details: the Platform stores order and transaction references. If checkout is enabled, Razorpay handles payment credentials; the Platform does not intentionally store card or bank numbers.

2.2. Information collected automatically:
- Operational request information, such as request identifiers, methods, paths, and response status, used to operate and troubleshoot the service. Page-view and advertising analytics are not configured in the current application.

3. PURPOSE OF PROCESSING

We process your personal data for the following purposes under the DPDP Act:
- To provide, maintain, and improve the Platform
- To authenticate accounts through Clerk and maintain the corresponding Platform account
- To verify Lawyer credentials and manage account approvals
- To process payments through Razorpay if checkout is enabled
- To create in-app notifications and reminders 24 hours and 10 minutes before confirmed, paid consultations. A 24-hour reminder is created only when the booking is confirmed in time. Email and browser push are optional and require both user opt-in and service configuration; provider acceptance does not guarantee arrival. No SMS appointment reminders are sent.
- To provide optional Twilio phone verification or video consultations when those features are enabled
- If call recording is enabled, to record and transcribe a consultation only after both participants have separately consented for that call; if either declines or withdraws consent, recording will not start or will be stopped
- To generate AI-assisted document drafts and translations from text you submit, using DeepSeek when configured
- To transcribe dictation audio you submit, using ElevenLabs through a Replit-managed connector when configured
- To respond to support requests
- To comply with legal obligations

4. CONSENT

4.1. By creating an account, you provide consent for the processing described in this policy.
4.2. You may withdraw consent at any time by contacting us at privacy@consultwithlawyer.in. Withdrawal does not affect the lawfulness of processing done before withdrawal.
4.3. Certain processing is necessary for performing the contract (providing the service) and cannot be opted out of while using the Platform.
4.4. Call recording requires a separate affirmative choice from both the Client and Lawyer for each consultation. Consent to use the Platform or join a video call is not consent to record it. If either participant declines, the call can continue without recording. Twilio carries live camera video and audio, but the app records only audio tracks and excludes video tracks. Either participant may withdraw consent during the call; recording will be stopped and the call may continue without recording if technically available. The consent choice and its time may be retained to document the choice and operate the service.

5. DATA SHARING

5.1. With Lawyers/Clients: Consultation details, chat messages, and deliverables are shared between the parties to a consultation as necessary to provide the service.
5.2. Payment processor: Paid consultation checkout remains disabled until Razorpay verification and qualified-counsel approval of the current policies and contact details are recorded. If enabled, Razorpay processes payments; its public buyer privacy notice is at https://razorpay.com/buyer-privacy-notice. That notice describes sharing with affiliates and service providers but does not establish the region or a service-specific retention period for this Platform's payment flow. The Platform stores order and transaction references, not card or bank numbers. We will verify the applicable Razorpay terms and settings before enabling checkout.
5.3. AI services: When configured and used, text you submit for drafting or translation is sent to DeepSeek. DeepSeek's general Privacy Policy says it processes and stores personal data in the People's Republic of China, may use personal data to improve and train its technology, and retains information based on account status, purpose, and legal or business needs. Its Open Platform Terms say the submitter retains any rights in submitted Inputs and DeepSeek assigns rights in Outputs, but do not establish API-specific storage locations, retention periods, or a no-training commitment. It is not clear that the general Privacy Policy's statements apply in the same way to API requests; therefore, do not assume that API inputs are excluded from model improvement or promptly deleted. See https://cdn.deepseek.com/policies/en-US/deepseek-privacy-policy.html and https://cdn.deepseek.com/policies/en-US/deepseek-open-platform-terms-of-service.html.

Dictation audio you submit is sent to ElevenLabs through a Replit-managed connector for transcription. ElevenLabs says standard customer data is stored in the United States; Enterprise customers can use isolated storage locations in the United States, European Union, India, or Singapore, but processing may still occur outside a selected location. Its Speech-to-Text API enables logging by default; zero-retention mode is an Enterprise feature, and this Platform's request does not select it. ElevenLabs' Terms grant a broad license to use Content to provide and improve services and develop new services and products. They provide an account-level opt-out for future use after the request is processed; that does not undo earlier use. The connected account's applicable terms and opt-out setting have not been confirmed. Its Privacy Policy describes retention as necessary for service and legal purposes and says voice data it generates is not kept longer than three years after the last interaction, subject to exceptions. These published terms do not establish a specific deletion period for this Platform's audio requests. See https://elevenlabs.io/docs/overview/administration/data-residency, https://elevenlabs.io/docs/api-reference/speech-to-text/convert, https://elevenlabs.io/terms-of-use, and https://elevenlabs.io/privacy-policy.

The Platform does not send all consultation content to an AI service automatically. The Replit connector acts as an intermediary for ElevenLabs requests; the public connector information reviewed does not establish the request-content processing location or retention period. See https://docs.replit.com/features/integrations/overview. We do not promise that any AI provider uses submitted content only on our instructions, that provider logging or model improvement is disabled, or that a particular region or deletion period applies.
5.4. Authentication: Clerk provides account sign-in and manages sign-in credentials. The Platform receives account identifiers and verified account information needed to operate your Platform account; it does not store your account password. Clerk's published Data Processing Addendum says it processes Customer Personal Data to provide the services under the agreement, while it may process account information as a separate controller for account administration and permitted service operations. It allows processing wherever Clerk or its subprocessors maintain facilities and provides for deletion of remaining Customer Personal Data within 90 days after the applicable agreement ends. This is not a per-record retention schedule, and the region and specific agreement applicable to this Platform's Clerk tenant have not been confirmed. See https://clerk.com/legal/dpa.
5.5. Optional communications and call recording: If enabled, Twilio may process your phone number for verification and carry live audio and camera video during a consultation. When both participants consent to recording, the app's Twilio recording rules save audio tracks only and exclude video tracks. ElevenLabs may process recorded audio to produce a transcript. The transcript is not sent to DeepSeek automatically; a Lawyer must separately request AI drafting from consultation content. Resend may process your email address for opted-in email notifications. Browser push uses the applicable browser/push service. These services are not enabled merely because an account exists. Provider locations, terms, and retention depend on the actual configuration and must be checked before activation. No SMS appointment reminders are sent.
5.6. We do not sell your personal data. We do not share personal data for advertising purposes.
5.7. We may disclose data if required by law, court order, or regulatory authority.

6. DATA STORAGE AND SECURITY

6.1. Platform account and service records are stored in the Platform database. Clerk manages sign-in credentials; this Platform does not store account passwords.
6.2. We implement reasonable security practices as required under the IT Act, 2000, and the IT Rules, 2011.
6.3. We use role-based access controls. Admin actions are logged in an audit trail.
6.4. Despite our measures, no electronic transmission or storage is 100% secure. You use the Platform at your own risk.

7. DATA RETENTION

7.1. Account data: retained while your account is active, and for up to 3 years after deletion for legal compliance.
7.2. Consultation transcripts and chat messages: retained for 1 year after the consultation, or longer if required by any pending legal proceeding.
7.3. Call recordings, if the feature is enabled: Twilio stores only audio tracks for the app's recording workflow; video tracks are excluded. The Platform requests deletion from Twilio after transcription succeeds. If transcription fails, it retries up to three times and then requests deletion; failed deletion requests are retried by the Platform. The Platform does not store the raw call audio in its database. Twilio may retain provider-side backups or records under its terms, so deletion from the active media resource does not guarantee immediate removal of every provider copy. Call recording is disabled by default and must not be enabled until the configured provider terms and applicable legal requirements have been reviewed.
For unprocessed call audio, the Platform also requests deletion once the recording session is 24 hours old. A background check reconciles completed rooms with Twilio to recover missed recording callbacks. These requests depend on the Platform and provider being available; failed requests are retried rather than treated as confirmed deletion.
7.4. Payment records: retained for 8 years as required under the Income Tax Act, 1961, and GST regulations.
7.5. Documents: retained while your account is active. Exported documents remain with you.

8. YOUR RIGHTS UNDER THE DPDP ACT

As a Data Principal, you have the right to:
- Access a summary of your personal data and processing activities
- Correct inaccurate or incomplete personal data
- Erase personal data that is no longer necessary (subject to legal retention requirements)
- Nominate another individual to exercise your rights in case of death or incapacity
- Grievance redressal (see Section 11 below)

To exercise these rights, email privacy@consultwithlawyer.in with your registered email address.

9. CHILDREN'S DATA

The Platform is intended for users aged 18 and above. We do not knowingly collect data from children. If we become aware that a minor has provided personal data, we will delete it promptly.

10. CROSS-BORDER DATA TRANSFER

The providers' published materials indicate that data may be processed outside India. DeepSeek's general Privacy Policy identifies the People's Republic of China for processing and storage; ElevenLabs identifies the United States as its standard storage location and offers separately configured Enterprise locations, with possible processing outside a selected location; Clerk's Data Processing Addendum permits processing wherever it or its subprocessors maintain facilities. These general statements do not confirm the region, account settings, agreement, or full processing path used for this Platform. ElevenLabs requests also pass through a Replit-managed connector, and the public connector information reviewed does not specify the processing region or request-content retention.

Razorpay checkout, Twilio communications and call recordings, Resend email, and browser push are conditional services. Their regions and retention terms must be checked against the actual configuration and applicable provider terms before they are enabled; this policy does not claim a particular region or provider retention period for them. Provider locations and terms can change. Where applicable, transfers will comply with requirements under the DPDP Act and rules notified under it. Qualified legal counsel must confirm the applicable transfer basis, notices, and safeguards before sensitive client matter data is sent to these providers or paid legal engagements are accepted.

11. GRIEVANCE OFFICER

In accordance with the IT Rules, 2011, and the DPDP Act, 2023, our Grievance Officer is:
Name: Bhagyashree Patil
Email: privacy@consultwithlawyer.in
Response time: We will acknowledge your grievance within 48 hours and resolve it within 30 days.

12. CHANGES TO THIS POLICY

We may update this Privacy Policy to reflect changes in law or our practices. Material changes will be notified via email or in-app notice at least 14 days before they take effect.

13. CONTACT

For privacy-related queries: privacy@consultwithlawyer.in`,
  }],

  refunds: [{
    revisionId: 'refunds-2026-10-08',
    effectiveDate: '2026-10-08',
    reviewStatus: 'approved',
    reviewedFingerprint: '4531531e3c8eaed6',
    content: `REFUND & CANCELLATION POLICY

Last updated: 8 October 2026

This Refund and Cancellation Policy applies to all paid services on the Consult with Lawyer platform operated by Eneru Technologies.

1. CONSULTATION CANCELLATIONS

1.1. Client-initiated cancellation: You may cancel a booked consultation at any time before the scheduled start time through the "Cancel" button on your bookings page.
1.2. Client-initiated cancellations do not qualify for a consultation refund, including cancellations before the session, except where mandatory applicable law requires otherwise.
1.3. No-show: If you do not join the consultation within the scheduled time window, no refund will be issued. The Lawyer's fee is considered earned.
1.4. Lawyer cancellation: If the assigned Lawyer cancels or declines a paid consultation, you may request a full refund from the payment history on your consultation page or the Plans page. A no-show or other dispute requires owner review and any remedy required by applicable law.

2. CONSULTATION REFUNDS

2.1. Ordinary consultation refunds are available for Lawyer cancellation only. A captured payment arriving after a request was cancelled or its scheduled start passed is treated as an unavailable-service payment and is eligible for a full refund. Mandatory statutory rights are not excluded.
2.2. We do not issue refunds for dissatisfaction with the legal advice received. Disputes regarding the quality of legal services are between you and the Lawyer.

3. DOCUMENT SUBSCRIPTION REFUNDS

3.1. Single document credit (₹10): Non-refundable once the credit has been consumed (a document has been created).
3.2. Unused document credits: Refundable within 7 days of purchase if no credit has been consumed. Contact support@consultwithlawyer.in.
3.3. 30-day document plan (₹499): Refundable within 7 days of purchase if no new or duplicated document has used that paid plan. Activation alone does not make an unused plan non-refundable. Once the paid plan is used to create a document it is not refundable, except as required by applicable law.
3.4. Free trial: No payment is involved; no refund applies.

4. HOW REFUNDS ARE PROCESSED

4.1. Request an eligible full refund from Payment history. Refunds are submitted through Razorpay to the original payment method. Associated unused credits or plan access are withdrawn while the request is processing; existing documents remain available for editing/export. An ambiguous provider response is reconciled rather than blindly submitting another refund.
4.2. Refund processing typically takes 5–10 business days depending on your bank or payment provider.
4.3. Payment history displays refund pending until Razorpay confirms processing, then refunded. Email delivery is not yet connected; do not rely on an email confirmation. Contact the platform owner with the order and payment references if a refund remains pending or fails.

5. DISPUTE RESOLUTION

5.1. For any payment dispute, first contact us at support@consultwithlawyer.in with your payment reference and a description of the issue.
5.2. We aim to resolve disputes within 7 business days.
5.3. If we are unable to resolve your concern, you may approach the appropriate Consumer Disputes Redressal Commission under the Consumer Protection Act, 2019.
5.4. For chargebacks initiated through your bank, we reserve the right to provide transaction records to Razorpay for dispute resolution.

6. CONTACT

Email: support@consultwithlawyer.in
Response time: We aim to respond within 2 business days.`,
  }],

  disclaimer: [{
    revisionId: 'disclaimer-2026-10-08',
    effectiveDate: '2026-10-08',
    reviewStatus: 'approved',
    reviewedFingerprint: 'ec45fc897af9196b',
    content: `DISCLAIMER

Last updated: 8 October 2026

PLEASE READ THIS DISCLAIMER CAREFULLY BEFORE USING THE LAW WRITER PLATFORM.

1. NO LEGAL ADVICE

The Consult with Lawyer platform ("Platform") is a technology tool that assists legal professionals in creating legal documents and connects clients with lawyers. The Platform itself does not provide legal advice, legal opinions, or legal representation.

2. NO ADVOCATE-CLIENT RELATIONSHIP

2.1. Creating an account, browsing lawyer profiles, or using document templates does not establish an advocate-client relationship.
2.2. A consultation booked through the Platform is a private engagement between the Client and the Lawyer. Whether it creates an advocate-client relationship is governed by the Advocates Act, 1961, and the Bar Council of India Rules. The Company is not a party to any such relationship.
2.3. The Company does not endorse, guarantee, or take responsibility for the legal advice, documents, or services provided by any Lawyer on the Platform.

3. AI-GENERATED CONTENT

3.1. When the relevant service is configured, the Platform can use AI for: (a) speech-to-text transcription of dictation audio submitted by a user; (b) transcription of a consultation call only when call recording is enabled and both participants separately consent; (c) document drafting from text a Lawyer submits, which may include consultation notes or a transcript; and (d) translation of submitted text into supported languages. Drafting and translation requests use DeepSeek; transcription uses ElevenLabs through a Replit-managed connector. Submitted text or audio is sent to the relevant provider for that request. Call transcripts are not sent to DeepSeek automatically; the Lawyer must review the transcript, select a template, acknowledge the provider disclosure, and request a draft. The draft is a preview only and is not delivered unless the Lawyer explicitly reviews and publishes it. Call recording is disabled by default. The Platform does not intentionally retain dictation audio as an account recording.
3.2. AI-generated content is assistive and may contain errors, omissions, or inaccuracies. It must be reviewed and verified by a qualified legal professional before use in any legal proceeding, court filing, regulatory submission, or contractual engagement.
3.3. The Company disclaims all liability for consequences arising from the use of AI-generated content without professional review.

4. TEMPLATES

4.1. Legal templates on the Platform are provided as starting points for common Indian legal documents. They are general in nature and may not address the specific requirements of your matter, jurisdiction, or court.
4.2. Templates reflect the law as understood at the time of creation. Laws and court rules change. Users must verify that templates are current and applicable to their case.
4.3. Criminal law templates offer references to both the Indian Penal Code / Code of Criminal Procedure (for cases registered before 1 July 2024) and the Bharatiya Nyaya Sanhita / Bharatiya Nagarik Suraksha Sanhita (for cases registered on or after 1 July 2024). Users must select the correct legal regime.

5. LAWYER VERIFICATION

5.1. We verify that Lawyers registered on the Platform hold a valid Bar Council enrolment number. This verification confirms enrolment; it does not constitute a character reference, competence assessment, or guarantee of the quality of services.
5.2. Ratings and reviews on the Platform are provided by users and reflect individual experiences. They are not professional evaluations.

6. LIMITATION OF LIABILITY

To the maximum extent permitted by law, the Company, its directors, employees, and affiliates shall not be liable for any direct, indirect, incidental, special, or consequential damages arising from: (a) use of or inability to use the Platform; (b) reliance on any content, document, or advice obtained through the Platform; (c) unauthorized access to your data; (d) errors or interruptions in AI services.

7. BAR COUNCIL COMPLIANCE

7.1. Lawyer profiles on the Platform are informational listings maintained by the Lawyers themselves, intended to help clients make informed choices. They are not advertisements within the meaning of Rule 36 of the Bar Council of India Rules.
7.2. Lawyers are responsible for ensuring their profile information complies with Bar Council of India Rules and their respective State Bar Council rules.

8. THIRD-PARTY SERVICES

The Platform uses Clerk for account sign-in and, when configured, DeepSeek for drafting and translation and ElevenLabs through a Replit-managed connector for transcription. Razorpay checkout, Twilio phone verification or audio calls, Resend email, and browser push are available only when their respective features are enabled. Call recording is disabled by default. If enabled, a consultation is recorded only after both participants separately consent; if either declines, the call may proceed unrecorded. Twilio processes the audio tracks and the Platform requests their deletion after transcription succeeds or after three failed attempts. ElevenLabs processes the tracks to create a transcript. No SMS appointment reminders are sent. MSG91 and Jitsi are not used by the current application. Third-party processing and availability are subject to each provider's current terms and privacy information; provider acceptance does not guarantee delivery or receipt.

9. GOVERNING LAW

This Disclaimer is governed by the laws of India. Any disputes arising from this Disclaimer shall be subject to the exclusive jurisdiction of the courts at New Delhi, India.

10. CONTACT

For questions about this Disclaimer: support@consultwithlawyer.in`,
  }, {
    revisionId: 'disclaimer-2026-11-29',
    effectiveDate: '2026-11-29',
    reviewStatus: 'pending-review',
    content: `DISCLAIMER

Last updated: 29 November 2026

PLEASE READ THIS DISCLAIMER CAREFULLY BEFORE USING THE LAW WRITER PLATFORM.

1. NO LEGAL ADVICE

The Consult with Lawyer platform ("Platform") is a technology tool that assists legal professionals in creating legal documents and connects clients with lawyers. The Platform itself does not provide legal advice, legal opinions, or legal representation.

2. NO ADVOCATE-CLIENT RELATIONSHIP

2.1. Creating an account, browsing lawyer profiles, or using document templates does not establish an advocate-client relationship.
2.2. A consultation booked through the Platform is a private engagement between the Client and the Lawyer. Whether it creates an advocate-client relationship is governed by the Advocates Act, 1961, and the Bar Council of India Rules. The Company is not a party to any such relationship.
2.3. The Company does not endorse, guarantee, or take responsibility for the legal advice, documents, or services provided by any Lawyer on the Platform.

3. AI-GENERATED CONTENT

3.1. When the relevant service is configured, the Platform can use AI for: (a) speech-to-text transcription of dictation audio submitted by a user; (b) transcription of consultation-call audio only when call recording is enabled and both participants separately consent; (c) document drafting from text a Lawyer submits, which may include consultation notes or a transcript; and (d) translation of submitted text into supported languages. Video consultations transmit live camera video and audio through Twilio. If recording is enabled, Twilio's recording rules include audio tracks only and exclude camera video. Drafting and translation requests use DeepSeek; transcription uses ElevenLabs through a Replit-managed connector. Submitted text or audio is sent to the relevant provider for that request. Call transcripts are not sent to DeepSeek automatically; the Lawyer must review the transcript, select a template, acknowledge the provider disclosure, and request a draft. The draft is a preview only and is not delivered unless the Lawyer explicitly reviews and publishes it. Call recording is disabled by default. The Platform does not intentionally retain dictation audio as an account recording.
3.2. AI-generated content is assistive and may contain errors, omissions, or inaccuracies. It must be reviewed and verified by a qualified legal professional before use in any legal proceeding, court filing, regulatory submission, or contractual engagement.
3.3. The Company disclaims all liability for consequences arising from the use of AI-generated content without professional review.

4. TEMPLATES

4.1. Legal templates on the Platform are provided as starting points for common Indian legal documents. They are general in nature and may not address the specific requirements of your matter, jurisdiction, or court.
4.2. Templates reflect the law as understood at the time of creation. Laws and court rules change. Users must verify that templates are current and applicable to their case.
4.3. Criminal law templates offer references to both the Indian Penal Code / Code of Criminal Procedure (for cases registered before 1 July 2024) and the Bharatiya Nyaya Sanhita / Bharatiya Nagarik Suraksha Sanhita (for cases registered on or after 1 July 2024). Users must select the correct legal regime.

5. LAWYER VERIFICATION

5.1. We verify that Lawyers registered on the Platform hold a valid Bar Council enrolment number. This verification confirms enrolment; it does not constitute a character reference, competence assessment, or guarantee of the quality of services.
5.2. Ratings and reviews on the Platform are provided by users and reflect individual experiences. They are not professional evaluations.

6. LIMITATION OF LIABILITY

To the maximum extent permitted by law, the Company, its directors, employees, and affiliates shall not be liable for any direct, indirect, incidental, special, or consequential damages arising from: (a) use of or inability to use the Platform; (b) reliance on any content, document, or advice obtained through the Platform; (c) unauthorized access to your data; (d) errors or interruptions in AI services.

7. BAR COUNCIL COMPLIANCE

7.1. Lawyer profiles on the Platform are informational listings maintained by the Lawyers themselves, intended to help clients make informed choices. They are not advertisements within the meaning of Rule 36 of the Bar Council of India Rules.
7.2. Lawyers are responsible for ensuring their profile information complies with Bar Council of India Rules and their respective State Bar Council rules.

8. THIRD-PARTY SERVICES

The Platform uses Clerk for account sign-in and, when configured, DeepSeek for drafting and translation and ElevenLabs through a Replit-managed connector for transcription. Razorpay checkout, Twilio phone verification or video consultations, Resend email, and browser push are available only when their respective features are enabled. Recording is disabled by default. If enabled, a consultation is recorded only after both participants separately consent; only audio tracks are included in the recording and camera video is excluded. If either participant declines, the call may proceed unrecorded. The Platform requests Twilio to delete recorded audio after transcription succeeds or after three failed attempts. ElevenLabs processes the audio tracks to create a transcript. No SMS appointment reminders are sent. MSG91 and Jitsi are not used by the current application. Third-party processing and availability are subject to each provider's current terms and privacy information; provider acceptance does not guarantee delivery or receipt.

9. GOVERNING LAW

This Disclaimer is governed by the laws of India. Any disputes arising from this Disclaimer shall be subject to the exclusive jurisdiction of the courts at New Delhi, India.

10. CONTACT

For questions about this Disclaimer: support@consultwithlawyer.in`,
  }],
  pricing: [{
    revisionId: 'pricing-2026-12-04',
    effectiveDate: '2026-12-04',
    reviewStatus: 'pending-review',
    content: `PRICING POLICY

Last updated: 4 December 2026

This policy explains how prices are displayed for services on the Consult with Lawyer platform operated by Eneru Technologies. It is an informational draft pending qualified counsel review, not legal advice. Please review the amount shown before confirming any purchase.

1. CONSULTATION FEES

1.1. Each Lawyer sets the listed fee for one 30-minute consultation. The fee is shown in Indian Rupees (INR) on the Lawyer's profile.
1.2. If an optional document package is selected, the Lawyer's profile may show a document-fee percentage. The complete amount for the selected package is displayed before the Client submits a request or proceeds to payment.
1.3. The displayed consultation amount is for the selected 30-minute session. It is not a per-minute rate. Any separate engagement or work beyond the Platform booking must be discussed and agreed directly with the Lawyer before that work begins.
1.4. A saved consultation request is not a charge or confirmed appointment. If checkout is enabled, payment is collected through the Platform's Razorpay checkout before the Lawyer can accept. A verified payment alone does not confirm an appointment; the Lawyer must accept the request.

2. DOCUMENT WORKSPACE PRICES

2.1. The free trial allows new-document creation for two days from account creation.
2.2. A single document credit is ₹10 and covers one new document. Duplicating a document counts as creating a new document.
2.3. The document plan is ₹499 for 30 days of unlimited new documents. It is a one-time purchase and does not renew automatically.
2.4. Editing and exporting existing documents remain available after a trial or paid plan expires. Any separate AI usage charges, allowances, or availability are shown in the Platform and are not included as unlimited AI use by the document plan.

3. CURRENCY, TAXES, AND PRICE CHANGES

3.1. Platform prices are shown in INR. Applicable taxes are included unless the relevant price display says otherwise.
3.2. Prices may be updated for future purchases. The amount shown in the final order summary before payment is the amount to review and accept. Do not proceed if the checkout amount differs from the price you intended to purchase; contact support@consultwithlawyer.in with the order reference if available.
3.3. A displayed offer or plan applies only to the service and duration described with it. A price change does not alter a purchase already verified by the Platform.

4. PAYMENT STATUS AND ERRORS

4.1. Checkout may be unavailable until the required payment-provider verification and, for paid consultations, qualified-counsel approval are complete. A disabled checkout does not create a payment obligation.
4.2. A payment is treated as paid only after the Platform verifies it with Razorpay. If a payment is pending, timed out, or its result is unclear, check Payment history before trying again. If two captured charges appear for the same order, contact support@consultwithlawyer.in with the order and payment references so the records can be checked. Do not send passwords, one-time codes, full card numbers, or other payment credentials.
4.3. Refund eligibility and processing are governed by the Refund & Cancellation Policy and applicable law. A pending provider response is not confirmation that a payment or refund has completed.

5. PAYMENT QUESTIONS

For pricing or payment questions, contact support@consultwithlawyer.in with the order reference if available. You may also submit a payment grievance through the in-app Grievances page. Do not include passwords, one-time codes, or full card numbers.

6. RELATED POLICIES

Read this policy together with the Terms of Service and Refund & Cancellation Policy. The Refund & Cancellation Policy explains eligibility for refunds; this Pricing Policy does not expand or reduce those rules.`,
  }],
};

// Add a new provider revision without editing or re-approving any historical
// text. The superseded wording remains available in the policy history.
for (const key of ['terms', 'privacy', 'disclaimer']) {
  const previous = policyRevisionHistory[key]!.at(-1)!;
  let content = previous.content
    .replaceAll('ElevenLabs through a Replit-managed connector', 'ElevenLabs using a server-side API key on Ubuntu (or a Replit-managed connector in Preview)')
    .replaceAll('through a Replit-managed connector for transcription', 'using a server-side API key on Ubuntu (or a Replit-managed connector in Preview) for transcription')
    .replaceAll("Twilio carries the live video and audio, but the app's recording rules save audio tracks only and exclude video tracks.", "LiveKit Cloud carries the live camera video and audio. Only separately consented microphone audio tracks are exported to the Platform's private storage; no camera video is exported or saved by this recording workflow.")
    .replaceAll('Twilio carries live camera video and audio, but the app records only audio tracks and excludes video tracks.', "LiveKit Cloud carries live camera video and audio, but the app exports only microphone audio tracks to private storage and excludes video tracks.")
    .replaceAll('Either participant may withdraw consent during the call; recording will be stopped and the call may continue without recording if technically available.', 'Either participant may withdraw consent during the call; the call is ended, unprocessed audio is discarded, and any rejoin is unrecorded.')
    .replaceAll('Live camera video may be transmitted through Twilio for the call, but video tracks are excluded from the app\'s recordings.', "Live camera video and audio are carried by LiveKit Cloud, but only microphone audio is exported to the app's private recording storage and video tracks are excluded.")
    .replaceAll('To provide optional Twilio phone verification or video consultations when those features are enabled', 'To provide optional Twilio phone verification or LiveKit Cloud video consultations when those features are enabled')
    .replaceAll('The Replit connector acts as an intermediary for ElevenLabs requests;', 'On Ubuntu, ElevenLabs requests use a server-side API key directly. In Replit Preview, the Replit connector acts as an intermediary for ElevenLabs requests;')
    .replaceAll('ElevenLabs requests also pass through a Replit-managed connector, and the public connector information reviewed does not specify the processing region or request-content retention.', 'Ubuntu sends ElevenLabs requests directly using a server-side API key. Replit Preview uses a Replit-managed connector; the public connector information reviewed does not specify its processing region or request-content retention.')
    .replaceAll('Razorpay checkout, Twilio communications and call recordings, Resend email, and browser push are conditional services.', 'Razorpay checkout, Twilio phone verification, LiveKit Cloud video and audio export, Resend email, and browser push are conditional services.')
    .replaceAll("Video consultations transmit live camera video and audio through Twilio. If recording is enabled, Twilio's recording rules include audio tracks only and exclude camera video.", "Video consultations transmit live camera video and audio through LiveKit Cloud. If recording is enabled, the Platform exports only microphone audio tracks to private storage; camera video is not recorded.")
    .replaceAll('Razorpay checkout, Twilio phone verification or video consultations, Resend email, and browser push are available only when their respective features are enabled.', 'Razorpay checkout, Twilio phone verification, LiveKit Cloud video consultations, Resend email, and browser push are available only when their respective features are enabled.')
    .replaceAll('The Platform requests Twilio to delete recorded audio after transcription succeeds or after three failed attempts.', "The Platform deletes temporary recorded audio from its private storage after transcription succeeds or after three failed attempts, and schedules deletion once the recording session is 24 hours old; failed deletion requests are retried.");
  if (key === 'privacy') {
    content = content
      .replace(/5\.5\. Optional communications and call recording:[\s\S]*?(?=\n5\.6\.)/,
        "5.5. Optional communications and call recording: If enabled, Twilio may process your phone number for verification. LiveKit Cloud carries the live video consultation and associated audio. Only after both participants separately opt in does the Platform start audio-only export of their microphone tracks through an authenticated encrypted WebSocket connection to the app server. On Ubuntu these temporary recordings are stored on the server's private persistent disk through the existing object-storage adapter, not in a public bucket and not as raw audio in PostgreSQL. Replit Preview uses its configured private object storage. Camera video is not exported or saved by this workflow. ElevenLabs may process recorded audio to produce a transcript. The transcript is not sent to DeepSeek automatically; a Lawyer must separately request AI drafting from consultation content. Resend may process your email address for opted-in email notifications. Browser push uses the applicable browser/push service. These services are not enabled merely because an account exists. LiveKit transports are encrypted in transit, but this server-side transcription workflow is not end-to-end encrypted against the providers: LiveKit and ElevenLabs can process the relevant media. Provider regions, terms, and retention must be checked against the actual account configuration before activation. No SMS appointment reminders are sent.")
      .replace(/7\.3\. Call recordings,[\s\S]*?(?=\n7\.4\.)/,
        "7.3. Call recordings, if the feature is enabled: only microphone audio tracks are exported to the Platform's private storage; video tracks are excluded. Temporary audio is deleted after transcription succeeds. If transcription fails, the Platform retries up to three times and then deletes the temporary audio; failed deletion requests are retried. For unprocessed audio, the Platform also schedules deletion once the recording session is 24 hours old. A background check reconciles LiveKit rooms and Egress jobs with the local audio inventory, recovers missed webhooks, and treats interrupted streams as incomplete rather than a successful recording. Withdrawal stops the call and causes unprocessed audio to be discarded without creating a transcript. The Platform does not store raw call audio in PostgreSQL. A stopped server cannot run deletion jobs, and provider-side logging or backups are governed by the provider's terms; deletion from active local storage does not guarantee immediate removal of every backup or provider copy. Call recording is disabled by default and must not be enabled until the configured provider terms and applicable legal requirements have been reviewed.");
  }
  content += "\n\nLIVEKIT CLOUD PROVIDER CHANGE\nLiveKit Cloud provides video transport and, only with both participants' consent, audio-only export for transcription. Review the actual project region, Egress access, provider terms, and privacy information before activation: https://livekit.io/legal/privacy-policy and https://livekit.io/legal/terms-of-service. No provider is guaranteed leak-proof. The Ubuntu operator is responsible for access controls, security updates, disk capacity, encrypted backups, and retention of server files. Temporary audio is not offered as a public download. Existing Twilio recordings may still be processed or deleted under the prior workflow during migration.";
  policyRevisionHistory[key]!.push({
    revisionId: `${key}-2026-11-30-livekit`,
    effectiveDate: '2026-11-30',
    reviewStatus: 'pending-review',
    content,
  });
}

// A new immutable Terms revision records the cyber-safety and conduct clauses.
// It intentionally remains pending until qualified counsel reviews this exact text.
{
  const previous = policyRevisionHistory.terms!.at(-1)!;
  const content = previous.content.replace(
    /8\. PROHIBITED CONDUCT\n\n[\s\S]*?(?=\n9\. LIMITATION OF LIABILITY)/,
    `8. CYBERSECURITY, ACCEPTABLE USE AND CLIENT AND LAWYER CONDUCT

8.1. Account security: Use only your own account, keep sign-in links and one-time codes private, sign out on shared devices, and tell us promptly if you suspect unauthorized access. We will never ask you to send your password, one-time code, or full payment credentials by chat or email.
8.2. Cybersecurity: You must not access another person's account, consultation, document, or Platform system without authorization; bypass access controls; probe, disrupt, or overload the Platform; scrape or bulk-download private information; introduce malware or phishing links; collect credentials; impersonate another person; or disclose another user's private or legal-matter information without authorization or a lawful basis. Do not test or exploit a suspected weakness. Report a suspected security issue promptly to support@consultwithlawyer.in, with only the information needed to identify the affected feature. Do not include case facts, credentials, payment details, or copies of private legal documents in an initial report.
8.3. Respectful conduct: Clients and Lawyers must communicate professionally and must not threaten, harass, stalk, discriminate against, sexually harass, coerce, blackmail, or defraud one another. Do not submit malicious or knowingly false material, misuse another person's identity, or pressure someone to disclose unrelated sensitive information.
8.4. Financial conduct: Lawyers must accurately display their Platform consultation fee and any document add-on, must not promise a legal outcome, and must not demand an undisclosed Platform-related charge or ask a Client to bypass the displayed checkout. Clients must review the displayed total and must not use messages or another account to evade Platform payment controls. Any separate legal engagement beyond the booked Platform service should have its scope and fee agreed directly with the Lawyer before that work begins.
8.5. Privacy and reporting: Share only information needed for the consultation and do not disclose the other participant's matter information outside the engagement except with authorization or as required by law. Clients may report a service concern through the in-app Grievances page; Clients and Lawyers may contact support@consultwithlawyer.in about safety, account access, or suspected security issues. Do not include unnecessary case details or credentials. We may review relevant records to address a report as described in the Privacy Policy and may restrict access for a suspected violation, subject to applicable law and any required notice.`);
  policyRevisionHistory.terms!.push({
    revisionId: 'terms-2026-12-04-client-safety',
    effectiveDate: '2026-12-04',
    reviewStatus: 'pending-review',
    requiresAcknowledgement: true,
    content,
  });
  const currentDraft = policyRevisionHistory.terms!.at(-1)!;
  const datedContent = currentDraft.content.replace(
    /^Last updated: \d{1,2} [A-Za-z]+ \d{4}$/m,
    'Last updated: 4 December 2026',
  );
  if (datedContent === currentDraft.content) {
    throw new Error('Could not update the Terms revision date before counsel review.');
  }
  policyRevisionHistory.terms!.push({
    revisionId: 'terms-2026-12-04-client-safety-revised',
    effectiveDate: '2026-12-04',
    reviewStatus: 'pending-review',
    requiresAcknowledgement: true,
    content: datedContent,
  });
}

export const policies: Record<string, string> = Object.fromEntries(
  Object.entries(policyRevisionHistory).map(([key, revisions]) => [
    key,
    revisions.at(-1)?.content ?? '',
  ]),
);

export function getCurrentPolicyRevision(key: string): PolicyRevision | undefined {
  return policyRevisionHistory[key]?.at(-1);
}

export function getPolicyReviewStatus(
  revision: PolicyRevision | undefined,
  platformCounselApprovalRecorded: boolean,
): PolicyReviewStatus {
  if (
    !revision
    || revision.reviewStatus !== 'approved'
    || revision.reviewedFingerprint !== policyTextFingerprint(revision.content)
    || !platformCounselApprovalRecorded
  ) {
    return 'pending-review';
  }
  return 'approved';
}

export const policyTitles: Record<string, string> = {
  terms: 'Terms of Service',
  privacy: 'Privacy Policy',
  refunds: 'Refund & Cancellation Policy',
  disclaimer: 'Disclaimer',
  pricing: 'Pricing Policy',
};
