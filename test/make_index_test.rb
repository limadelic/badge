require 'minitest/autorun'
require 'json'
require 'tmpdir'
require 'make'
require_relative 'shields_helpers'

class MakeIndexTest < Minitest::Test
  include ShieldsHelpers

  COVERAGE_JSON = File.expand_path('fixtures/coverage.json', __dir__)

  def setup
    stub_shields
  end

  def env(extra = {})
    { 'LABEL' => 'cukes', 'MESSAGE' => '3/3', 'COLOR' => 'brightgreen', 'BRANCH' => 'main',
      'EVENT_NAME' => 'push', 'LOGO' => '', 'FILES' => '' }.merge(extra)
  end

  def cukes_page
    uri = 'features/login.feature'
    messages = [
      { 'gherkinDocument' => { 'uri' => uri, 'feature' => { 'name' => 'Login' } } },
      { 'pickle' => { 'id' => 'p', 'uri' => uri, 'name' => 'pass', 'steps' => [] } },
      { 'testCase' => { 'id' => 'c', 'pickleId' => 'p', 'testSteps' => [] } },
      { 'testCaseStarted' => { 'id' => 'r', 'testCaseId' => 'c' } },
      { 'testStepFinished' => { 'testCaseStartedId' => 'r', 'testStepId' => 's',
                                'testStepResult' => { 'status' => 'PASSED' } } }
    ]
    "<html><body><script>window.CUCUMBER_MESSAGES = #{JSON.generate(messages)};</script></body></html>\n"
  end

  def page(dir, name, text)
    File.join(dir, name).tap { |path| File.write(path, text) }
  end

  def test_themed_link_page_gets_index_that_keeps_query
    Dir.mktmpdir do |dir|
      out = Make.run(env('FILES' => page(dir, 'cukes.html', cukes_page)), site: File.join(dir, 'site'))
      index = File.read(File.join(out['dir'], 'index.html'))
      assert_includes index, %(location.replace("cukes.html" + location.search + location.hash))
      assert_includes index, %(<a href="cukes.html">cukes.html</a>)
    end
  end

  def test_index_escapes_the_file_name
    Dir.mktmpdir do |dir|
      out = Make.run(env('FILES' => page(dir, 'a&b.html', cukes_page)), site: File.join(dir, 'site'))
      index = File.read(File.join(out['dir'], 'index.html'))
      assert_includes index, %(location.replace("a%26b.html" + location.search + location.hash))
      assert_includes index, %(<a href="a%26b.html">a&amp;b.html</a>)
    end
  end

  def test_index_escapes_hash_space_question_and_percent
    index = IndexPage.build('a#b c?d%e.html')
    assert_includes index, %(location.replace("a%23b%20c%3Fd%25e.html" + location.search + location.hash))
    assert_includes index, %(<a href="a%23b%20c%3Fd%25e.html">a#b c?d%e.html</a>)
  end

  def test_index_has_a_viewport_for_phones
    index = IndexPage.build('cukes.html')
    assert_includes index, %(<meta name="viewport" content="width=device-width, initial-scale=1">)
  end

  def test_index_has_an_inline_icon
    assert_includes IndexPage.build('cukes.html'), Icon::TAG
  end

  def test_index_keeps_the_slash_of_a_path
    index = IndexPage.build('cover/index.html')
    assert_includes index, %(location.replace("cover/index.html" + location.search + location.hash))
    assert_includes index, %(<a href="cover/index.html">cover/index.html</a>)
  end

  def test_existing_index_stays
    Dir.mktmpdir do |dir|
      files = [page(dir, 'cukes.html', cukes_page), page(dir, 'index.html', 'mine')].join(' ')
      out = Make.run(env('FILES' => files, 'LINK' => 'cukes.html'), site: File.join(dir, 'site'))
      assert_equal 'mine', File.read(File.join(out['dir'], 'index.html'))
    end
  end

  def test_no_index_without_themed_page
    Dir.mktmpdir do |dir|
      out = Make.run(env('FILES' => page(dir, 'rubocop.html', '<html>offenses</html>')), site: File.join(dir, 'site'))
      refute File.exist?(File.join(out['dir'], 'index.html'))
    end
  end

  def test_no_index_for_lint
    Dir.mktmpdir do |dir|
      stub(Fetch).get { Reply.new('200', '<svg role="img" aria-label="lint: 3/3"><title>lint: 3/3</title></svg>') }
      files = page(dir, 'cukes.html', cukes_page)
      out = Make.run(env('LABEL' => 'lint', 'FILES' => files), site: File.join(dir, 'site'))
      refute File.exist?(File.join(out['dir'], 'index.html'))
    end
  end

  def test_coverage_page_is_its_own_index
    stub_shields(Reply.new('200', '<svg aria-label="coverage: 94%"></svg>'))
    Dir.mktmpdir do |dir|
      html = "<!doctype html>\n<title>Coverage report</title>\n<p>94.0% covered</p>\n"
      files = [page(dir, 'index.html', html), page(dir, 'coverage.json', File.read(COVERAGE_JSON))].join(' ')
      out = Make.run(env('LABEL' => 'coverage', 'MESSAGE' => '94%', 'FILES' => files), site: File.join(dir, 'site'))
      assert_equal html, File.read(File.join(out['dir'], 'index.html'))
      assert_match(%r{coverage/index\.html\z}, out['link'])
    end
  end

  def test_no_index_for_url_link
    Dir.mktmpdir do |dir|
      out = Make.run(env('FILES' => page(dir, 'cukes.html', cukes_page), 'LINK' => 'https://example.com/r'),
                     site: File.join(dir, 'site'))
      refute File.exist?(File.join(out['dir'], 'index.html'))
    end
  end
end
