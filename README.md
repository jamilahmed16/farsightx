# FarSightX

WordPress theme and companion plugin for [farsightx.com](https://farsightx.com/).

- `theme/farsightx` is the block theme: design, templates and page patterns.
- `plugin/farsightx-core` adds publications, their advertising details, and the enquiry form.

Requires WordPress 6.5 and PHP 7.4 or newer.

## Install

1. Run `./build.sh` to create `dist/farsightx.zip` and `dist/farsightx-core.zip`.
2. In wp-admin, upload and activate the theme, then the plugin.
3. Click **Create the pages** in the notice. It adds Home, Advertise and About, and never changes existing pages.
4. Add magazines under **Publications**. Only published ones appear on the site and in the enquiry form.
5. Set the enquiry address under **Settings > General**. Every enquiry is also saved under **Enquiries**.

Fonts and artwork are bundled, so pages load nothing from other sites. Quantico is used under the SIL Open Font License.
