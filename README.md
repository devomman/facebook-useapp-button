# Facebook Use App button redirect

One HTML file for a Facebook Page **Use App** button. It sends an iPhone or iPad to an App Store URL, an Android device to a Google Play URL, and every other browser to a website.

![Facebook Page button labeled Use App](fbuseappbutton.png)

## Set the destinations

Open [`redirect-app.html`](redirect-app.html). The script assigns three addresses:

- the App Store URL for an iPhone or iPad user agent
- the Google Play URL for an Android user agent
- the website URL for every other browser

The addresses in the file are placeholders. Replace them with the `https://` URLs for your app and site, then upload the file. A typical public address is `https://yourdomain.com/redirect-app.html`.

## Add the Facebook button

1. Open the Facebook Page.
2. Add a button and choose **Use App**.
3. Paste the URL of the uploaded file.

Someone who taps the button loads your file. The script reads the user agent and navigates to the matching destination. It does not take a destination from the query string or the hash.

## Keep the redirect closed

Edit destinations only inside the file. Do not send people to an address taken from `?url=` or the hash. That is an open redirect: anyone can wrap your Facebook URL around a phishing site, and the Page button still looks like yours.

Use `https://` for the store and the website. A `javascript:` or `data:` destination runs or loads in the visitor's browser. Do not add a `<base>` tag, an iframe, or a meta refresh. Those move the visitor without the checks you can see in the script.

Host the file on a domain you control. Prefer `location.replace` over assigning `window.location`, so the redirect page does not trap the Back button.

Automatic redirects fail in some in-app browsers, and they give someone using a keyboard or a screen reader no choice. When the visit should wait for a click, publish a normal HTML page of links beside this file.

## Check changes

GitHub Actions runs on pull requests and on `master`:

```sh
node scripts/check-redirect-html.js
node test/check-redirect-html.test.js
```

The checker looks at every HTML file in the repository root. It requires a doctype and a title, and it rejects dangerous schemes, embedded URL credentials, protocol-relative redirects, meta refresh, base tags, and iframes. `redirect-app.html` must still contain an App Store URL and a Play Store URL.
