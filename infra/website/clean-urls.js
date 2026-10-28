// CloudFront Function (viewer request, cloudfront-js-2.0): serves clean
// addresses from the website bucket, like tools/site/serve.mjs does locally.
// /fr and /fr/ ask for fr/index.html; a file is asked for as it is. A page
// that does not exist makes S3 answer 403, which the distribution's error
// response turns into the app shell (/index.html), which redirects by browser
// language. www. is sent to the same page on the bare domain; the site uses
// no query strings, so the redirect drops them.
function handler(event) {
  const request = event.request;
  const uri = request.uri;
  const host = request.headers.host.value;
  if (host.startsWith('www.')) {
    return {
      statusCode: 301,
      statusDescription: 'Moved Permanently',
      headers: { location: { value: 'https://' + host.slice(4) + uri } },
    };
  }
  const lastSegment = uri.slice(uri.lastIndexOf('/') + 1);
  if (uri.endsWith('/')) {
    request.uri = uri + 'index.html';
  } else if (!lastSegment.includes('.')) {
    request.uri = uri + '/index.html';
  }
  return request;
}
