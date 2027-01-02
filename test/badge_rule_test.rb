require 'minitest/autorun'
require 'badge_rule'

class BadgeRuleTest < Minitest::Test
  def badge(height: 20, fill: '#555')
    %(<svg height="#{height}"><rect width="58" height="#{height}" fill="#{fill}"/>
      <rect x="58" width="71" height="20" fill="#4b0"/></svg>)
  end

  def test_right_badge_has_no_fault
    assert_nil BadgeRule.fault(badge)
  end

  def test_height_other_than_twenty_is_a_fault
    assert_equal 'height 24, not 20', BadgeRule.fault(badge(height: 24))
  end

  def test_label_colour_other_than_grey_is_a_fault
    assert_equal 'label side #dd4343, not #555', BadgeRule.fault(badge(fill: '#dd4343'))
  end

  def test_label_colour_matches_in_any_hex_form
    assert_nil BadgeRule.fault(badge(fill: '#00aa00'), '#0a0')
  end

  def test_label_colour_name_checks_height_only
    assert_nil BadgeRule.fault(badge(fill: '#dd4343'), 'black')
  end

  def test_badge_without_label_side_is_a_fault
    assert_equal 'label side missing, not #555', BadgeRule.fault('<svg height="20"></svg>')
  end
end
