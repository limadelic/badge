require 'minitest/autorun'
require 'rr'
require 'check'
require_relative 'check_helpers'

class CheckPagesTest < Minitest::Test
  include CheckHelpers

  def test_folder_with_svg_is_checked_on_pages_with_fresh_version
    stub(SecureRandom).hex(4) { 'aaaaaaaa' }
    seen = []
    http = lambda do |url|
      seen << url
      served[url]
    end
    assert_equal [0, []], run_with(base, routes, http)
    assert_includes seen, "#{PAGES_SVG}?v=aaaaaaaa"
    refute(seen.any? { |url| url.start_with?('https://img.shields.io') })
  end

  def test_svg_without_message_is_bad
    reason = "The page of main (cukes) is not on the site: #{PAGES_SVG}: aria-label \"cukes 91\", not \"cukes: 3/3\""
    assert_equal [1, [reason]], check(http: { PAGES_SVG => ok(svg('cukes 91')) })
  end

  def test_svg_without_label_is_bad
    reason = "The page of main (cukes) is not on the site: #{PAGES_SVG}: aria-label \"3/3\", not \"cukes: 3/3\""
    assert_equal [1, [reason]], check(http: { PAGES_SVG => ok(svg('3/3')) })
  end

  def test_svg_with_message_inside_another_is_bad
    reason = "The page of main (cukes) is not on the site: #{PAGES_SVG}: aria-label \"cukes: 13/3\", not \"cukes: 3/3\""
    assert_equal [1, [reason]], check(http: { PAGES_SVG => ok(svg('cukes: 13/3')) })
  end

  def test_svg_with_escaped_message_is_good
    json = JSON.generate(schemaVersion: 1, label: 'cukes', message: '5% & <6', color: 'brightgreen')
    assert_equal [0, []], check(http: { BADGE => ok(json), PAGES_SVG => ok(svg('cukes: 5% &amp; &lt;6')) })
  end

  def test_svg_http_error_is_bad
    expected = ["The page of main (cukes) is not on the site: #{PAGES_SVG}: HTTP 404"]
    assert_equal [1, expected], check(http: { PAGES_SVG => bad_status })
  end

  def test_svg_no_response_is_bad
    expected = ["The page of main (cukes) is not on the site: #{PAGES_SVG}: no response"]
    assert_equal [1, expected], check(http: { PAGES_SVG => nil })
  end

  def test_svg_not_svg_type_is_bad
    expected = ["The page of main (cukes) is not on the site: #{PAGES_SVG}: content-type image/png"]
    assert_equal [1, expected], check(http: { PAGES_SVG => ok(svg('cukes 3/3'), 'image/png') })
  end

  def test_svg_is_not_asked_when_badge_json_is_bad
    expected = ["The page of main (cukes) is not on the site: #{BADGE}: HTTP 404"]
    assert_equal [1, expected], check(http: { BADGE => bad_status, PAGES_SVG => bad_status })
  end

  def test_live_folder_without_svg_is_red
    assert_equal [1, ['main/cukes has no badge.svg']], check(svgs: [])
  end

  def test_live_pr_without_svg_is_red
    assert_equal [1, ['7/cukes has no badge.svg']], pr_check(http: pr_served, svgs: [])
  end
end
