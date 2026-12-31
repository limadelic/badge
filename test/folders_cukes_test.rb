require 'minitest/autorun'
require 'tmpdir'
require 'folders'

class FoldersCukesTest < Minitest::Test
  def page(messages)
    json = JSON.generate(messages).gsub('<') { '\x3C' }
    "<html><body><script>window.CUCUMBER_MESSAGES = #{json};</script></body></html>\n"
  end

  def feature(uri)
    { 'gherkinDocument' => { 'uri' => uri, 'feature' => {} } }
  end

  def scenario(uri)
    [
      { 'pickle' => { 'id' => "p#{uri}", 'uri' => uri } },
      { 'testCase' => { 'id' => "t#{uri}", 'pickleId' => "p#{uri}" } }
    ]
  end

  def attempt(id, uri, status, retried: false)
    [
      { 'testCaseStarted' => { 'id' => id, 'testCaseId' => "t#{uri}" } },
      { 'testStepFinished' => { 'testCaseStartedId' => id, 'testStepResult' => { 'status' => status } } },
      { 'testCaseFinished' => { 'testCaseStartedId' => id, 'willBeRetried' => retried } }
    ]
  end

  def folders(*messages)
    Folders::Cukes.folders(page(messages.flatten))
  end

  def test_passed_feature_is_green
    uri = 'features/cli/a.feature'
    messages = [feature(uri), scenario(uri), attempt('r1', uri, 'PASSED')]
    assert_equal({ 'dirs' => ['cli'], 'red' => false, 'count' => 1 }, folders(messages).fetch(uri))
  end

  def test_failed_step_is_red
    uri = 'features/cli/a.feature'
    messages = [feature(uri), scenario(uri), attempt('r1', uri, 'FAILED')]
    assert_equal({ 'dirs' => ['cli'], 'red' => true, 'count' => 1 }, folders(messages).fetch(uri))
  end

  def test_undefined_is_red
    uri = 'features/cli/a.feature'
    messages = [feature(uri), scenario(uri), attempt('r1', uri, 'UNDEFINED')]
    assert_equal({ 'dirs' => ['cli'], 'red' => true, 'count' => 1 }, folders(messages).fetch(uri))
  end

  def test_failed_then_passed_on_retry_is_green
    uri = 'features/cli/a.feature'
    messages = [feature(uri), scenario(uri), attempt('r1', uri, 'FAILED', retried: true), attempt('r2', uri, 'PASSED')]
    assert_equal({ 'dirs' => ['cli'], 'red' => false, 'count' => 1 }, folders(messages).fetch(uri))
  end

  def test_failed_twice_is_red
    uri = 'features/cli/a.feature'
    messages = [feature(uri), scenario(uri), attempt('r1', uri, 'FAILED', retried: true), attempt('r2', uri, 'FAILED')]
    assert_equal({ 'dirs' => ['cli'], 'red' => true, 'count' => 1 }, folders(messages).fetch(uri))
  end

  def test_root_feature_has_no_dirs
    uri = 'features/x.feature'
    messages = [feature(uri), scenario(uri), attempt('r1', uri, 'PASSED')]
    assert_equal({ 'dirs' => [], 'red' => false, 'count' => 1 }, folders(messages).fetch(uri))
  end

  def test_count_is_scenarios_and_outline_examples
    uri = 'features/cli/a.feature'
    pickles = %w[p1 p2 p3 p4].map { |id| { 'pickle' => { 'id' => id, 'uri' => uri } } }
    assert_equal 4, folders(feature(uri), pickles).dig(uri, 'count')
  end

  def test_nested_feature_keeps_its_dirs_under_features
    a = 'features/cli/a.feature'
    b = 'features/cli/config/b.feature'
    data = folders(feature(a), feature(b))
    assert_equal [['cli'], %w[cli config]], [data.dig(a, 'dirs'), data.dig(b, 'dirs')]
  end

  def test_code_features_start_is_cut_at_features
    uri = 'code/features/cli/a.feature'
    assert_equal ['cli'], folders(feature(uri)).dig(uri, 'dirs')
  end

  def test_no_features_dir_keeps_all_dirs
    uri = 'cli/a.feature'
    assert_equal ['cli'], folders(feature(uri)).dig(uri, 'dirs')
  end

  def test_less_than_in_a_dir_name_is_read
    uri = 'features/a<b/x.feature'
    assert_equal ['a<b'], folders(feature(uri)).dig(uri, 'dirs')
  end

  def test_real_backslash_x3c_in_a_dir_name_is_read
    uri = 'features/a\\x3C/x.feature'
    assert_equal ['a\\x3C'], folders(feature(uri)).dig(uri, 'dirs')
  end

  def test_bad_messages_give_no_folders
    assert_nil Folders::Cukes.folders('<script>window.CUCUMBER_MESSAGES = [nope];</script>')
  end

  def test_bad_messages_leave_the_page_as_it_is
    html = "<html><body><script>window.CUCUMBER_MESSAGES = [nope];</script></body></html>\n"
    Dir.mktmpdir do |dir|
      path = File.join(dir, 'report.html')
      File.write(path, html)
      Folders.cukes(path)
      assert_equal html, File.read(path)
    end
  end

  def size(selector)
    Folders.asset('tree.css')[/^#{Regexp.escape(selector)} \{[^}]*font-size: ([^;]+);/, 1]
  end

  def test_cukes_page_sizes_are_in_the_block
    selectors = ['#report h1', '#report section > div > h2', '#report section > h2',
                 '#report h3', '#report p', '#report pre', '#report code']
    selectors.each { |selector| assert_equal '16px', size(selector), selector }
  end
end

class FoldersCukesSearchTest < Minitest::Test
  def test_folders_open_on_the_applied_filter_not_on_typing
    js = Folders.asset('tree.js')
    assert_includes js, "new URLSearchParams(location.search).has('query')"
    refute_includes js, 'input[name="query"]'
  end
end

class FoldersCukesCssTest < Minitest::Test
  def wrap(selector)
    css = Folders.asset('tree.css')
    css[/@media \(max-width: 480px\) \{.*?#{Regexp.escape(selector)} \{[^}]*flex-wrap: ([^;]+);/m, 1]
  end

  def test_cukes_header_wraps_under_480px
    assert_equal 'wrap', wrap('#report article > section:first-child > div')
  end
end

class FoldersRowsCssTest < Minitest::Test
  def rule(selector)
    Folders.asset('tree.css')[/^#{Regexp.escape(selector)} \{([^}]*)\}/, 1].to_s
  end

  def test_folder_feature_and_group_rows_are_32_high_on_both_pages
    body = rule('.fo-folder, [style*="--fo-level"] > h3 > button')
    assert_includes body, 'padding-top: 4px;'
    assert_includes body, 'padding-bottom: 4px;'
    assert_includes body, 'line-height: 24px;'
  end

  def test_rows_have_no_border_and_no_margin_between_them
    assert_includes rule('[style*="--fo-level"]'), 'border-top: 0;'
    assert_includes rule('.example_group:has(> dl > .fo-folder)'), 'margin-bottom: 0;'
    assert_includes rule('dl:has(> .fo-folder)'), 'padding-bottom: 0;'
  end

  def test_search_and_rows_start_at_the_heading_edge
    assert_includes rule('#report section > div > div:has(> form)'), 'padding-left: 0;'
    assert_includes rule('[style*="--fo-level"] > h3 > button'), 'padding-left: calc(var(--fo-level) * 1.25em);'
  end

  def test_rows_after_the_first_have_no_top_border
    assert_includes rule('#report [style*="--fo-level"] + [style*="--fo-level"]'), 'border-top: 0;'
  end

  def test_search_icon_sits_over_the_box_edge
    assert_includes rule('#report form > div'), 'position: relative;'
    assert_includes rule('#report form > div > svg'), 'position: absolute;'
    assert_includes rule('#report form > div > svg'), 'left: 0;'
    assert_includes rule('#report form > div > input'), 'padding-left: 1.5em;'
  end
end

class FoldersCukesNarrowCssTest < Minitest::Test
  def narrow(selector)
    css = Folders.asset('tree.css')
    css[/@media \(max-width: 480px\) \{(.*?)^\}/m, 1][/^  #{Regexp.escape(selector)} \{([^}]*)\}/, 1].to_s
  end

  def test_header_row_fits_the_screen
    body = narrow('#report article > section:first-child > div')
    assert_includes body, 'box-sizing: border-box;'
    assert_includes body, 'max-width: 100%;'
  end

  def test_header_children_can_shrink
    assert_includes narrow('#report article > section:first-child > div > *'), 'min-width: 0;'
  end

  def test_empty_header_child_is_hidden
    assert_includes narrow('#report article > section:first-child > div > :empty'), 'display: none;'
  end

  def test_search_cell_form_and_inner_div_fit_the_screen
    ['#report section > div > div:has(> form)', '#report form', '#report form > div'].each do |selector|
      body = narrow(selector)
      assert_includes body, 'min-width: 0;', selector
      assert_includes body, 'max-width: 100%;', selector
      assert_includes body, 'box-sizing: border-box;', selector
    end
  end

  def test_search_input_fits_the_screen
    body = narrow('#report form > div > input')
    assert_includes body, 'width: 100%;'
    assert_includes body, 'min-width: 0;'
    assert_includes body, 'max-width: 100%;'
    assert_includes body, 'box-sizing: border-box;'
  end
end
