# Blog SEO
- [x] Create three English articles and a public blog index.
- [x] Add navigation, article metadata and sitemap entries.
- [x] Verify desktop/mobile reading, links and missing-article handling.

# Post missions
- [x] Restore admin post creation and member access to post missions.
- [x] Verify post fields, simulated saving and community links hidden before reservation.
- [x] Leave subreddit-recovery mission creation to the owner; do not publish a mission on their behalf.
- [x] Rename post missions to community recovery and show all five account conditions clearly.
- [x] Verify the admin creation form and member page without publishing a mission.
# Community recovery applications
- [x] Add secure applications for up to ten accounts and admin eligibility review for recovery missions only.
- [x] Raise the recovery application limit from five to ten in the database, member copy and admin counter.
- [x] Unlock instructions only for the selected member and email them once.
- [x] Verify application, selection, rejection and submission rules against the real database (rolled back) and in the browser.
- [x] Fix mission list and applications failing for signed-in members (policy called a function members cannot run).
- [ ] After the owner publishes: remove members' direct read access to mission link, title, body, flair and instructions (old published code still reads them, so locking earlier would break the live site).
- [ ] After publishing: confirm the selection email on a real selection (not sent in tests).
- [x] Replace "Inactive community to recover" with "Where to publish the recovery request".
- [x] Add an exclusive, rare Community recovery publication email using the real payout and an $8 default for new missions.
- [x] Verify the email content and publication routing without sending a real campaign.
- [x] Keep the comment daily cap independent from recovery announcements.
- [x] Prevent duplicate recovery announcements during simultaneous publications.

# Password recovery
- [x] Separate login from confirmation and password recovery pages.
- [x] Validate recovery only on password submission; show expired-link errors and prevent false email success.
- [x] Verify recovery and error paths in the browser and tests (simulated authentication; no real password changed).
