require 'minitest/autorun'

class ThemesDrawnTest < Minitest::Test
  STAGE = File.join(__dir__, '..', 'lib', 'themes', 'stage')

  FILES = %w[matrix/cuke.css matrix/cuke.js matrix/live.js classic/cards.css classic/classic.css
             classic/sign.css].freeze
  NAMES = %w[cuke-trail cuke-light cuke-stage cuke-ring cuke-turn cuke-head rabbit].freeze

  def test_matrix_has_no_ring_trail_or_rabbit
    text = FILES.map { |file| File.read(File.join(STAGE, file), encoding: 'UTF-8') }.join.downcase
    assert_empty(NAMES.select { |name| text.include?(name) })
  end

  def test_search_clear_is_not_drawn
    calm = File.read(File.join(STAGE, 'shared', 'calm.css'), encoding: 'UTF-8')
    assert_empty(calm.scan(/svg|cancel-button/))
  end
end
