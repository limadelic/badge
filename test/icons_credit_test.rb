require 'minitest/autorun'

class IconsCreditTest < Minitest::Test
  CREDITS = File.expand_path('../CREDITS.md', __dir__)

  def test_credits_name_both_icon_sets_and_their_licences
    text = File.read(CREDITS)
    assert_includes text, 'simple-icons'
    assert_includes text, 'CC0 1.0 Universal'
    assert_includes text, 'Lucide'
    assert_includes text, 'ISC License'
  end
end
