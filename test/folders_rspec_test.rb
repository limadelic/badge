require 'minitest/autorun'
require 'tmpdir'
require 'folders'

class FoldersRspecTest < Minitest::Test
  FEATURE = '[{"gherkinDocument":{"uri":"features/cli/a.feature","feature":{}}}]'.freeze
  SPEC_PAGE = '<html><body><div id="rspec-header"></div><div class="results"><div id="div_group_1" ' \
              'class="example_group passed"><dl style="margin-left: 0px;"><dd class="example passed">' \
              '<span class="passed_spec_name">b</span></dd></dl></div></div></body></html>'.freeze
  SPEC_JSON = '{"examples":[{"id":"./spec/checks/a_spec.rb[1:1]","description":"b","status":"passed",' \
              '"file_path":"./spec/checks/a_spec.rb"}],"summary":{"errors_outside_of_examples_count":0}}'.freeze
  OTHER_JSON = SPEC_JSON.sub('"b"', '"c"').freeze
  SPEC_FOLDERS = 'window.FOLDERS = {"div_group_1":{"dirs":["checks","div_group_1"],"red":false,"count":1}};'.freeze
  VIEWPORT = '<meta name="viewport" content="width=device-width, initial-scale=1">'.freeze
  HEADED_PAGE = SPEC_PAGE.sub('<html><body>', '<html><head><title>specs</title></head><body>').freeze

  def with_page(html, files = {})
    Dir.mktmpdir do |dir|
      page = File.join(dir, 'report.html')
      File.write(page, html)
      files.each { |name, text| File.write(File.join(dir, name), text) }
      Folders.add(dir)
      File.read(page)
    end
  end

  def test_rspec_page_with_its_json_gets_folders_once
    out = with_page(SPEC_PAGE, 'specs.json' => SPEC_JSON)
    assert_equal 1, out.scan('<style>').length
    assert_equal 1, out.scan('window.FOLDERS =').length
    assert_includes out, SPEC_FOLDERS
  end

  def test_rspec_page_without_its_json_stays_the_same
    assert_equal SPEC_PAGE, with_page(SPEC_PAGE)
    assert_equal SPEC_PAGE, with_page(SPEC_PAGE, 'specs.json' => OTHER_JSON)
    assert_equal SPEC_PAGE, with_page(SPEC_PAGE, 'cucumber.json' => FEATURE)
  end

  def test_rspec_page_with_cucumber_json_beside_gets_folders_from_its_json
    out = with_page(SPEC_PAGE, 'cucumber.json' => FEATURE, 'specs.json' => SPEC_JSON)
    assert_includes out, SPEC_FOLDERS
  end

  def test_rspec_page_gets_one_viewport_meta_in_its_head
    out = with_page(HEADED_PAGE, 'specs.json' => SPEC_JSON)
    assert_equal 1, out.scan(VIEWPORT).length
    assert_includes out, "<head>\n#{VIEWPORT}"
  end

  def test_rspec_page_with_a_viewport_meta_keeps_one
    out = with_page(HEADED_PAGE.sub('<title>', "#{VIEWPORT}<title>"), 'specs.json' => SPEC_JSON)
    assert_equal 1, out.scan(VIEWPORT).length
  end

  def test_rspec_page_run_twice_keeps_one_viewport_meta
    Dir.mktmpdir do |dir|
      page = File.join(dir, 'report.html')
      File.write(page, HEADED_PAGE)
      File.write(File.join(dir, 'specs.json'), SPEC_JSON)
      2.times { Folders.add(dir) }
      assert_equal 1, File.read(page).scan(VIEWPORT).length
    end
  end

  def test_rspec_group_is_shown_only_when_one_of_its_tests_passes
    assert_includes Folders.asset('specs.js'), "item.els.some(passes) ? 'block' : 'none'"
  end

  def size(selector)
    Folders.asset('tree.css')[/^#{Regexp.escape(selector)} \{[^}]*font-size: ([^;]+);/, 1]
  end

  SIZES = {
    '#rspec-header h1' => '20px',
    '#rspec-header #summary #totals' => '18px',
    '#rspec-header #summary #duration' => '12px',
    '#rspec-header #display-filters label' => '12px',
    '.results dl' => '16px',
    '.results .duration' => '12px',
    '.results .backtrace' => '16px',
    '.results .ruby' => '16px',
    '.results pre' => '16px',
    '.fo-count' => '16px'
  }.freeze

  def test_rspec_page_sizes_are_in_the_block
    SIZES.each { |selector, px| assert_equal px, size(selector), selector }
  end
end
