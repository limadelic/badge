require 'minitest/autorun'
require_relative 'contrast_helper'

class ThemesMatrixFenceTest < Minitest::Test
  SYNTAX = File.join(__dir__, '..', 'lib', 'themes', 'stage', 'matrix', 'syntax.css')

  def css = File.read(SYNTAX, encoding: 'UTF-8')

  def var(name) = css[/^\s*#{name}: (#\h{6});/, 1]

  def ground = Contrast.rgb(var('--x-out-ground'))

  def test_fence_is_4_5_to_1_on_the_output_ground
    assert_operator Contrast.ratio(Contrast.rgb(var('--x-fence')), ground), :>=, 4.5
  end

  def test_fence_is_dimmer_than_the_output_text
    fence = Contrast.ratio(Contrast.rgb(var('--x-fence')), ground)
    output = Contrast.ratio(Contrast.rgb(var('--x-out')), ground)
    assert_operator fence, :<, output
  end
end
