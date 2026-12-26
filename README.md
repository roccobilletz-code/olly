# Olly

Your quiet helper for online compliance. Olly watches German online shops for withdrawal-button, legal-page, cookie, accessibility, broken-link, and layout issues.

Domain placeholder: [heyolly.de](https://heyolly.de)  
Contact placeholder: `hello@heyolly.de`

**Not legal advice.** The checks are automated technical checks.

## Local start

```bash
npm install
npm run dev
```

The app runs at [http://127.0.0.1:3000](http://127.0.0.1:3000). Without `DATABASE_URL` it uses a local PGlite database in `.pglite/`.

## Notes

- The scanner blocks private, local, and internal addresses.
- Dashboard demo sites are labeled as samples and can be removed.
- Impressum and Datenschutz are placeholders: `[TODO: Fill in owner details before public launch]`.
- Checkout is not connected yet. Early-access requests are stored in the database.
