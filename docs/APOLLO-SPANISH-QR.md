# Spanish mantel QR
- Permanent Spanish URL: https://callharbison.com/go/apollo-es
- Original Spanish video: https://youtu.be/fYTyx7iuivE
- English signs continue to use https://callharbison.com/go/apollo. Do not replace printed English codes.
- Spanish has its own audit history and revision number, managed in Harbison HQ → Apollo QR → Spanish mantel QR. Clear that field to restore the original Spanish video. Only an approved destination or exact YouTube video is accepted.
- For a private Vercel preview, apply migrations/apollo-spanish.sql as owner on the existing isolated preview Apollo database. Grant the configured Apollo runtime role SELECT and INSERT on apollo.spanish_revisions. Schema USAGE should already be granted for the Apollo app. Repeat against production Apollo storage only for the approved release. Do not apply this migration to the CRM or reuse production credentials in preview.
- The original Spanish video is the safe fallback if Spanish settings storage is unavailable; a fallback redirect alone does not prove the settings are dynamic. Before printing, verify the production HQ save with an approved destination and the intended initial destination, confirm English settings are unchanged, then scan the Spanish proof on a real phone.
- To roll back Spanish destination without invalidating its printed path, save the previous approved Spanish link in HQ. If rolling back the application to a build predating the Spanish route, keep a temporary exact redirect for /go/apollo-es in place so the printed code does not break.
