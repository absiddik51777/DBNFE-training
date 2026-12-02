# BNFE Trainee Portal Prep & Userscript Workflow

This module prepares, validates, and formats trainee records locally (`localStorage` only — no server storage or BNFE auto-login) so trainees can be registered on `https://bnfe.mysoftheaven.com/students/create` via a browser userscript.

## Workflow Overview

1. **Install the Userscript (`Setup` tab)**
   - **Android**: Install Firefox from Google Play, add the **Violentmonkey** extension, and download or paste `public/bnfe-form-filler.user.js`.
   - **Desktop**: Install **Tampermonkey** (or Violentmonkey) on Chrome/Edge/Firefox and import `public/bnfe-form-filler.user.js`.

2. **Import & Map Trainees (`Import` tab)**
   - Import directly from existing app trainees (filterable by batch, automatically mapping 17-digit IDs to `brn` and 10/13-digit IDs to `nid`), OR
   - Upload an `.xlsx` / `.csv` spreadsheet via SheetJS and map columns to BNFE fields (the column mapping is remembered in `localStorage`), OR
   - Paste JSON or manually add a trainee.

3. **Validate & Crop Passport Photos (`Edit` tab)**
   - Automatically converts Bangla digits (`০-৯`) to English digits (`0-9`) on `brn`, `nid`, `mobile`, `dateOfBirth`, `startDate`, and `education`.
   - Enforces `dd-mm-yyyy` real dates (DOB not in the future), 17-digit BRN, 11-digit Bangladeshi mobile (`01[3-9]xxxxxxxx`), and English name characters (`A-Z`, spaces, `. ' -`).
   - Built-in interactive passport photo cropper compresses selected or captured photos to **under 100 KB JPEG** data URLs.

4. **Copy JSON & Track Registration (`List` tab)**
   - Select trainees and click **Copy for BNFE** (any missing or incomplete fields trigger a non-blocking warning while still letting you copy all available fields; missing fields remain blank on BNFE for manual entry).
   - Paste the copied JSON array into the floating **BNFE Form Filler** panel on `https://bnfe.mysoftheaven.com/students/create`, click **Load JSON** -> **Fill Form**, complete any remaining fields, verify everything manually, and press **Save** on BNFE yourself.
   - Mark records **Copied** or **Registered** (with optional **BNFE Candidate ID**).
