// CloudFront Function (viewer request, cloudfront-js-2.0): serves clean
// addresses from the website bucket, like tools/site/serve.mjs does locally.
// /fr and /fr/ ask for fr/index.html; a file is asked for as it is. A page
// that does not exist makes S3 answer 403, which the distribution's error
// response turns into the app shell (/index.html), which redirects by browser
// language.
function handler(event) {
  const request = event.request;
  const uri = request.uri;
  const lastSegment = uri.slice(uri.lastIndexOf('/') + 1);
  if (uri.endsWith('/')) {
    request.uri = uri + 'index.html';
  } else if (!lastSegment.includes('.')) {
    request.uri = uri + '/index.html';
  }
  return request;
}
