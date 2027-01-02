require 'minitest/autorun'
require 'json'
require 'tmpdir'
require 'make'
require_relative 'shields_helpers'

class MakeCoverageTest < Minitest::Test
  include ShieldsHelpers

  ROOT = '/work/app'.freeze
  COVER = '<svg role="img" aria-label="coverage: 50%"><title>coverage: 50%</title></svg>'.freeze
  SHA = ('a' * 40).freeze
  JSON_TEXT = JSON.generate(
    'meta' => { 'simplecov_version' => '0.22.0', 'root' => ROOT },
    'coverage' => { "#{ROOT}/lib/a.rb" => { 'lines' => [1, 0] } }
  ).freeze

  def setup
    stub(Fetch).get { Reply.new('200', COVER) }
  end

  def env(extra = {})
    { 'LABEL' => 'coverage', 'MESSAGE' => '50%', 'COLOR' => 'red', 'BRANCH' => 'main',
      'EVENT_NAME' => 'pull_request', 'PR_NUMBER' => '7', 'LOGO' => '', 'FILES' => '',
      'REPO' => 'limadelic/eli' }.merge(extra)
  end

  def json_file(dir, text = JSON_TEXT, name = 'coverage.json')
    File.join(dir, name).tap { |path| File.write(path, text) }
  end

  def test_page_is_the_index_and_no_json_is_in_site
    Dir.mktmpdir do |dir|
      site = File.join(dir, 'site')
      Make.run(env('FILES' => json_file(dir)), site: site)
      assert_includes File.read(File.join(site, '7', 'coverage', 'index.html')), 'eli coverage'
      assert_equal [File.join(site, '7', 'coverage', 'badge.json')], Dir.glob(File.join(site, '**', '*.json'))
    end
  end

  def test_link_is_the_page
    Dir.mktmpdir do |dir|
      out = Make.run(env('FILES' => json_file(dir)), site: File.join(dir, 'site'))
      assert_equal '7/coverage/index.html', out['link']
    end
  end

  def test_link_by_json_name_is_the_page
    Dir.mktmpdir do |dir|
      out = Make.run(env('FILES' => json_file(dir), 'LINK' => 'coverage.json'), site: File.join(dir, 'site'))
      assert_equal '7/coverage/index.html', out['link']
    end
  end

  def test_url_link_stays
    Dir.mktmpdir do |dir|
      out = Make.run(env('FILES' => json_file(dir), 'LINK' => 'https://example.com/c'), site: File.join(dir, 'site'))
      assert_equal 'https://example.com/c', out['link']
    end
  end

  def test_commit_and_repo_come_from_origin
    stub(Origin).of { Origin.new('limadelic/badge', SHA) }
    Dir.mktmpdir do |dir|
      site = File.join(dir, 'site')
      Make.run(env('FILES' => json_file(dir)), site: site)
      page = File.read(File.join(site, '7', 'coverage', 'index.html'))
      assert_includes page, SHA
      assert_includes page, 'https://github.com/limadelic/badge'
    end
  end

  def test_no_root_in_any_file_under_site
    Dir.mktmpdir do |dir|
      site = File.join(dir, 'site')
      Make.run(env('FILES' => json_file(dir)), site: site)
      Dir.glob(File.join(site, '**', '*')).each do |path|
        refute_includes File.read(path), ROOT if File.file?(path)
      end
    end
  end

  def test_no_simplecov_json_is_copied_even_the_second
    Dir.mktmpdir do |dir|
      other = File.join(dir, 'other')
      Dir.mkdir(other)
      site = File.join(dir, 'site')
      Make.run(env('FILES' => "#{json_file(dir)} #{json_file(other, JSON_TEXT, 'second.json')}"), site: site)
      assert_equal [File.join(site, '7', 'coverage', 'badge.json')], Dir.glob(File.join(site, '**', '*.json'))
      assert_includes File.read(File.join(site, '7', 'coverage', 'index.html')), 'eli coverage'
    end
  end

  def test_other_json_is_copied_as_before
    Dir.mktmpdir do |dir|
      other = File.join(dir, 'data.json')
      File.write(other, '{"a":1}')
      broken = json_file(dir, '{', 'broken.json')
      site = File.join(dir, 'site')
      Make.run(env('FILES' => "#{other} #{broken}"), site: site)
      assert_equal '{"a":1}', File.read(File.join(site, '7', 'coverage', 'data.json'))
      assert_equal '{', File.read(File.join(site, '7', 'coverage', 'broken.json'))
    end
  end

  def test_own_index_stays_and_page_goes_to_coverage_html
    Dir.mktmpdir do |dir|
      index = File.join(dir, 'index.html')
      File.write(index, 'mine')
      site = File.join(dir, 'site')
      out = Make.run(env('FILES' => "#{index} #{json_file(dir)}"), site: site)
      assert_equal 'mine', File.read(File.join(site, '7', 'coverage', 'index.html'))
      assert_includes File.read(File.join(site, '7', 'coverage', 'coverage.html')), 'eli coverage'
      assert_equal '7/coverage/coverage.html', out['link']
    end
  end
end

class MakeCoverageFolderTest < Minitest::Test
  JSON_TEXT = '{"meta":{"simplecov_version":"0.22.0"},"coverage":{"a.rb":{"lines":[1]}}}'.freeze

  def test_simplecov_json_in_a_folder_is_not_copied
    Dir.mktmpdir do |dir|
      folder = make_folder(dir)
      site = File.join(dir, 'site')
      Make.run(env('FILES' => folder), site: site)
      assert_empty simplecov_in(site)
      assert_equal '{"a":1}', File.read(File.join(site, '7', 'coverage', 'cov', 'data.json'))
      assert File.file?(File.join(folder, 'deep', 'run.json'))
    end
  end

  def make_folder(dir)
    folder = File.join(dir, 'cov')
    Dir.mkdir(folder)
    Dir.mkdir(File.join(folder, 'deep'))
    File.write(File.join(folder, 'coverage.json'), JSON_TEXT)
    File.write(File.join(folder, 'deep', 'run.json'), JSON_TEXT)
    File.write(File.join(folder, 'data.json'), '{"a":1}')
    folder
  end

  def simplecov_in(site)
    Dir.glob(File.join(site, '**', '*.json')).select { |file| CoveragePage::Site.json?(file) }
  end

  def env(extra = {})
    { 'LABEL' => 'coverage', 'MESSAGE' => '50%', 'COLOR' => 'red', 'BRANCH' => 'main',
      'EVENT_NAME' => 'pull_request', 'PR_NUMBER' => '7', 'LOGO' => '', 'FILES' => '' }.merge(extra)
  end
end
