require 'minitest/autorun'
require 'open3'

class ThemesTreeTest < Minitest::Test
  STAGE = File.join(__dir__, '..', 'lib', 'themes', 'stage')
  SHARED = File.join(STAGE, 'shared')
  RUN = File.join(__dir__, 'stage', 'storm', 'run.json')

  def test_cukes_side_list_is_a_tree
    out, status = Open3.capture2e('node', File.join(__dir__, 'stage', 'tree_test.js'), SHARED, RUN)
    assert status.success?, out
  end

  def test_cukes_tree_line_is_one_border_left
    css = File.read(File.join(STAGE, 'matrix', 'cukes.css'))
    assert_equal 1, css.scan('border-left: 1px solid color-mix(in srgb, var(--small), var(--ground))').size
    rules = css.scan(/^[^{}]*\b(?:sign|kids|head)\b[^{}]*\{[^}]*\}/)
    refute_empty rules
    rules.each { |rule| refute_match(/clip-path|svg|::before|::after/, rule) }
  end

  def test_cukes_dim_spares_a_failed_row
    css = File.read(File.join(STAGE, 'matrix', 'cukes.css'))
    assert_includes css, ".list.dim .item:not(.failed) > a:not(.lit) {\n  opacity: 0.15;\n}"
  end

  def test_cukes_phone_list_rows_stand_40px_apart
    phone = File.read(File.join(STAGE, 'matrix', 'cukes.css'))[/@media \(max-width: 899px\) \{.*?^\}/m]
    assert_includes phone, ".list > .folder + .folder {\n    margin-top: 0;\n  }"
  end
end
