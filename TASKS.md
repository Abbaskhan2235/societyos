# SocietyOS implementation checklist

The website brief supersedes the SRS for MySQL and website-only delivery. The confirmed
frontend stack is now React + Vite + JavaScript + React Router.
The workspace folder is `scoietyos1`; the active development database is `societyos_web_dev`.

- [x] Inspect source requirements, empty workspace, Node and XAMPP configuration.
- [x] Establish Express/TypeScript API and migrate the frontend from Next.js to React/Vite/JavaScript.
- [x] Add MySQL schema, versioned migrations and fictional development seed.
- [x] Implement cookie sessions, four roles and society/ownership enforcement.
- [x] Implement and verify request → quote → booking → completion → cash → review.
- [x] Implement decision-based verification, voluntary campaigns/offers, complaints, notifications and core governance.
- [x] Add responsive website, setup/API/permission documentation and automated API checks.
- [x] Implement public pages, role prefixes/deep links, auth/society contexts, API/cache layers and DOM integration checks.
- [ ] Perform real browser interaction, keyboard and visual testing.
- [x] Add blocks/houses and additive membership-review migration, preserving existing units.
- [x] Add private request/verification uploads and versioned API response compatibility.
- [ ] Agree production verification evidence, file retention/deletion and scanning policy.
- [ ] Add campaign-offer acceptance linked to explicitly confirmed individual bookings.
- [ ] Complete policy settings, advanced list filters/sorts and reporting refinements.
- [ ] Agree pilot policy, privacy/retention, operational identity verification and production deployment details.

Development policy: new residents require society membership approval; providers require society approval;
providers confirm bookings; residents report cash and assigned providers confirm receipt.
Campaign participation is voluntary and does not create bookings automatically.
Password resets require an administrator-issued token until delivery is configured.
