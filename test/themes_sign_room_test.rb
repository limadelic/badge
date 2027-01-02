require 'minitest/autorun'

class ThemesSignRoomTest < Minitest::Test
  CUKES = File.join(__dir__, '..', 'lib', 'themes', 'stage', 'matrix', 'cukes.css')
  ROOM = 5

  def css = File.read(CUKES, encoding: 'UTF-8')

  def rule(selector) = css[/^#{Regexp.escape(selector)} \{(.*?)\n\}/m, 1]

  def left(selector)
    body = rule(selector)
    (body[/padding: \d+px 0 \d+px (\d+)px;/, 1] || body[/padding-left: (\d+)px;/, 1] || 0).to_i
  end

  def bar = css[/^\.item\.here,\n\.head\.here \{(.*?)\n\}/m, 1][/inset (\d+)px 0 0 var\(--bright\)/, 1].to_i

  def test_sign_keeps_room_from_the_bar
    assert_operator left('.list .head') - bar, :>=, ROOM
  end

  def test_file_name_keeps_room_from_the_bar
    assert_operator left('.item > a') - bar, :>=, ROOM
  end
end
