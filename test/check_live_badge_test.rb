require 'minitest/autorun'
require 'check'
require_relative 'check_helpers'

class CheckLiveBadgeTest < Minitest::Test
  include CheckHelpers

  def badge_svg(label, height: 20, fill: '#555')
    %(<svg height="#{height}" role="img" aria-label="#{label}">) +
      %(<rect width="58" height="#{height}" fill="#{fill}"/></svg>)
  end

  def test_right_badge_is_green
    assert_equal [0, []], check(http: { PAGES_SVG => ok(svg('cukes: 3/3')) })
  end

  def test_badge_with_wrong_height_is_red
    reason = "The page of main (cukes) is not on the site: #{PAGES_SVG}: height 24, not 20"
    assert_equal [1, [reason]], check(http: { PAGES_SVG => ok(badge_svg('cukes: 3/3', height: 24)) })
  end

  def test_badge_with_wrong_label_colour_is_red
    reason = "The page of main (cukes) is not on the site: #{PAGES_SVG}: label side #dd4343, not #555"
    assert_equal [1, [reason]], check(http: { PAGES_SVG => ok(badge_svg('cukes: 3/3', fill: '#dd4343')) })
  end

  def test_caller_label_colour_is_not_red
    json = JSON.generate(schemaVersion: 1, label: 'cukes', message: '3/3', color: 'brightgreen', labelColor: '0a0')
    http = { BADGE => ok(json, 'application/json'), PAGES_SVG => ok(badge_svg('cukes: 3/3', fill: '#0a0')) }
    assert_equal [0, []], check(http:)
  end

  def test_own_page_404_is_red
    page = CheckPages::PAGE
    expected = ["The page of main (cukes) is not on the site: #{page}: HTTP 404"]
    assert_equal [1, expected], check(http: { page => bad_status })
  end

  def test_own_pr_page_404_is_red
    page = CheckPages::PR_PAGE
    expected = ["The page of PR 7 (cukes) is not on the site: #{page}: HTTP 404"]
    assert_equal [1, expected], pr_check(http: pr_served(page => bad_status))
  end
end
