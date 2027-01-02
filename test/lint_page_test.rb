require 'minitest/autorun'
require 'tmpdir'
require 'json'
require 'lint_page'
require 'make'
require_relative 'shields_helpers'

class LintPageTest < Minitest::Test
  include ShieldsHelpers

  HTML = <<~HTML.freeze
    <!DOCTYPE html>
    <html>
      <head>
        <meta charset="utf-8">
        <title>RuboCop Inspection Report</title>
      </head>
      <body class="lint">
        <h1>RuboCop</h1>
      </body>
    </html>
  HTML

  LINK = '<a href="https://github.com/limadelic/dude">dude</a>'.freeze
  LINT_SVG = '<svg role="img" aria-label="lint: 3"><title>lint: 3</title></svg>'.freeze

  def env(files)
    { 'LABEL' => 'lint', 'MESSAGE' => '3', 'COLOR' => 'red', 'BRANCH' => 'main',
      'EVENT_NAME' => 'push', 'LOGO' => '', 'FILES' => files, 'REPO' => 'limadelic/dude' }
  end

  def page(dir, html = HTML)
    File.join(dir, 'lint.html').tap { |path| File.write(path, html) }
  end

  def test_title_and_first_link_are_the_only_change
    Dir.mktmpdir do |dir|
      path = page(dir)
      LintPage.write(path, 'limadelic/dude')
      expected = HTML.sub('RuboCop Inspection Report</title>', 'dude lint</title>')
                     .sub('<body class="lint">', "<body class=\"lint\">#{LINK}")
      assert_equal expected, File.read(path)
    end
  end

  def test_second_run_changes_nothing
    Dir.mktmpdir do |dir|
      path = page(dir)
      LintPage.write(path, 'limadelic/dude')
      once = File.read(path)
      LintPage.write(path, 'limadelic/dude')
      assert_equal once, File.read(path)
    end
  end

  def test_page_without_title_gets_one
    Dir.mktmpdir do |dir|
      path = page(dir, '<html><head></head><body>x</body></html>')
      LintPage.write(path, 'limadelic/dude')
      assert_equal "<html><head><title>dude lint</title></head><body>#{LINK}x</body></html>", File.read(path)
    end
  end

  def test_repo_name_is_escaped
    Dir.mktmpdir do |dir|
      path = page(dir)
      LintPage.write(path, 'limadelic/<b>')
      html = File.read(path)
      assert_includes html, '<title>&lt;b&gt; lint</title>'
      assert_includes html, '<a href="https://github.com/limadelic/&lt;b&gt;">&lt;b&gt;</a>'
    end
  end

  def test_no_repo_name_leaves_page_alone
    Dir.mktmpdir do |dir|
      path = page(dir)
      LintPage.add(dir, '')
      assert_equal HTML, File.read(path)
    end
  end

  def test_make_of_lint_label_puts_title_and_link_on_page_and_keeps_the_number
    stub_shields(Reply.new('200', LINT_SVG))
    Dir.mktmpdir do |dir|
      out = Make.run(env(page(dir)), site: File.join(dir, 'site'))
      assert_includes read(out, 'lint.html'), '<title>dude lint</title>'
      assert_includes read(out, 'lint.html'), LINK
      assert_equal '3', JSON.parse(read(out, 'badge.json'))['message']
    end
  end

  def read(out, name)
    File.read(File.join(out['dir'], name))
  end
end
