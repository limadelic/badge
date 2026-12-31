require 'minitest/autorun'
require 'tmpdir'
require 'rr'
require 'make'
require 'folders'
require_relative 'shields_helpers'

class FoldersTest < Minitest::Test
  include ShieldsHelpers

  CUKES = "<html><body><p>x</p></body><body><script>window.CUCUMBER_MESSAGES = [];</script></body></html>\n".freeze
  RSPEC = "<html><body><p>rspec</p></body></html>\n".freeze
  FEATURE = '[{"gherkinDocument":{"uri":"features/cli/a.feature","feature":{}}}]'.freeze
  NO_BODY = "<script>window.CUCUMBER_MESSAGES = [];</script>\n".freeze
  LAST_BODY = %r{</body>(?!.*</body>)}m

  def with_page(html)
    Dir.mktmpdir do |dir|
      page = File.join(dir, 'report.html')
      File.write(page, html)
      Folders.add(dir)
      File.read(page)
    end
  end

  def injected(html)
    html.sub(LAST_BODY) { "#{Folders.block({}, 'cukes.js')}</body>" }
  end

  def env(source)
    { 'LABEL' => 'cukes', 'MESSAGE' => '3/3', 'COLOR' => 'brightgreen', 'BRANCH' => 'main',
      'EVENT_NAME' => 'push', 'LOGO' => 'cucumber', 'FILES' => source }
  end

  def test_cucumber_page_gets_style_and_script_once_before_last_body
    out = with_page(CUKES)
    assert_equal 1, out.scan('<style>').length
    assert_equal injected(CUKES), out
  end

  def test_rspec_page_stays_the_same
    assert_equal RSPEC, with_page(RSPEC)
  end

  def test_text_that_names_the_global_stays_the_same
    html = "<html><body><p>window.CUCUMBER_MESSAGES</p></body></html>\n"
    assert_equal html, with_page(html)
  end

  def test_cucumber_page_with_a_feature_without_pickles_has_count_zero
    html = "<body><script>window.CUCUMBER_MESSAGES = #{FEATURE};</script></body>"
    assert_includes with_page(html), '"count":0'
  end

  def test_cucumber_page_one_dir_down_gets_style_and_script
    Dir.mktmpdir do |dir|
      Dir.mkdir(File.join(dir, 'reports'))
      page = File.join(dir, 'reports', 'report.html')
      File.write(page, CUKES)
      Folders.add(dir)
      assert_equal injected(CUKES), File.read(page)
    end
  end

  def test_page_without_body_stays_the_same
    assert_equal NO_BODY, with_page(NO_BODY)
  end

  def test_page_that_is_not_utf8_stays_the_same
    bytes = "<html><body>\xFF</body><body><script>window.CUCUMBER_MESSAGES = [];</script></body></html>\n".b
    Dir.mktmpdir do |dir|
      page = File.join(dir, 'report.html')
      File.binwrite(page, bytes)
      Folders.add(dir)
      assert_equal bytes, File.binread(page)
    end
  end

  def with_external(encoding)
    was = Encoding.default_external
    Encoding.default_external = encoding
    yield
  ensure
    Encoding.default_external = was
  end

  def test_cucumber_page_with_non_ascii_text_gets_folders_under_us_ascii
    html = "<body><p>café</p><script>window.CUCUMBER_MESSAGES = #{FEATURE};</script></body>"
    Dir.mktmpdir do |dir|
      page = File.join(dir, 'report.html')
      File.write(page, html)
      with_external(Encoding::US_ASCII) { Folders.add(dir) }
      assert_includes File.read(page), '"dirs":["cli"]'
    end
  end

  def test_make_puts_folders_in_the_copied_page_and_not_the_source
    stub_shields
    Dir.mktmpdir do |src|
      source = File.join(src, 'cucumber.html')
      File.write(source, CUKES)
      Dir.mktmpdir do |site|
        dir = Make.run(env(source), site: site)['dir']
        assert_equal injected(CUKES), File.read(File.join(dir, 'cucumber.html'))
      end
      assert_equal CUKES, File.read(source)
    end
  end
end
