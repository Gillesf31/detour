# Values the mocked AWS provider gives instead of random strings, where the
# configuration checks their format.

mock_resource "aws_s3_bucket" {
  defaults = {
    arn = "arn:aws:s3:::bm-map-website-test"
  }
}

mock_resource "aws_cloudfront_function" {
  defaults = {
    arn = "arn:aws:cloudfront::111122223333:function/bm-map-clean-urls"
  }
}

mock_resource "aws_cloudfront_distribution" {
  defaults = {
    arn = "arn:aws:cloudfront::111122223333:distribution/ETEST"
  }
}

mock_resource "aws_eip" {
  defaults = {
    public_ip = "15.156.1.2"
  }
}
