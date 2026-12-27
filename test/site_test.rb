require 'minitest/autorun'
require 'fileutils'
require 'rbconfig'
require 'shellwords'
require 'tmpdir'
require 'yaml'
require 'rr'
require 'site'

class SiteTest < Minitest::Test
  ROOT = File.expand_path('..', __dir__)
  WORKFLOW = File.join(ROOT, '.github/workflows/badge.yml')

  def clear_args
    steps = YAML.load_file(WORKFLOW).fetch('jobs').fetch('site').fetch('steps')
    run = steps.find { |step| step['name'] == 'Copy badges from this run' }.fetch('run')
    line = run.lines.find { |text| text.include?('ruby badge/lib/site.rb') }
    line.split('ruby badge/', 2).last.strip.shellsplit
  end

  def test_clear_call_in_badge_yml_drops_only_its_label_folder
    Dir.mktmpdir do |dir|
      %w[7/cukes 7/cover main/cukes].each do |folder|
        FileUtils.mkdir_p(File.join(dir, '_site', folder))
        File.write(File.join(dir, '_site', folder, 'badge.svg'), '')
      end
      args = clear_args
      IO.popen({ 'PREFIXES' => '7', 'LABELS' => 'cukes=cucumber.json' },
               [RbConfig.ruby, File.join(ROOT, args.shift), *args], chdir: dir, &:read)
      assert_equal %w[7/cover main/cukes], Dir.glob('*/*', base: File.join(dir, '_site')).sort
    end
  end

  def test_folders_skip_files_and_sort
    stub(Dir).children('_site') { %w[unit index.html main] }
    stub(File).directory? { |path| !path.end_with?('.html') }
    assert_equal %w[main unit], Site.new('_site').folders
  end

  def test_svg_is_seen_only_when_the_label_dir_has_it
    stub(File).file?('_site/main/cukes/badge.svg') { true }
    stub(File).file?('_site/unit/cukes/badge.svg') { false }
    site = Site.new('_site')
    assert site.svg?('main', 'cukes')
    refute site.svg?('unit', 'cukes')
  end

  def test_labels_are_the_names_before_the_equals
    assert_equal %w[cukes cover], Site.labels("cukes=cucumber.json\n\ncover=\n")
  end

  def test_clear_drops_each_label_folder_of_each_prefix
    Dir.mktmpdir do |path|
      %w[main/cukes main/cover main/other 7/cukes unit/cukes].each { |dir| FileUtils.mkdir_p(File.join(path, dir)) }
      Site.new(path).clear(%w[main 7], %w[cukes cover])
      assert_equal %w[main/other unit/cukes], Dir.glob('*/*', base: path).sort
    end
  end
end
