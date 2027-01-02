require 'tmpdir'
require 'fileutils'
require 'origin'
require_relative 'cukes_report_helpers'

module CukesLinks
  include CukesMessages

  FEATURE = 'features/cli/login.feature'.freeze

  def with_repo(files)
    Dir.mktmpdir do |dir|
      Dir.chdir(dir) do
        commit(files)
        yield Origin.new('owner/repo', Origin.git('rev-parse', 'HEAD').strip, public: true)
      end
    end
  end

  def commit(files)
    git('init', '-q')
    files.each do |path, body|
      FileUtils.mkdir_p(File.dirname(path))
      File.write(path, body)
    end
    git('add', '-A')
    git('-c', 'user.name=t', '-c', 'user.email=t@t', '-c', 'commit.gpgsign=false', 'commit', '-qm', 'x')
  end

  def git(*)
    system('git', *, out: File::NULL, err: File::NULL)
  end

  def base(text = 'boom')
    messages = scenario(FEATURE, 'logs in', STEP, [[0, 'FAILED', text]])
    messages[0]['gherkinDocument']['feature']['location'] = { 'line' => 2 }
    messages
  end

  def linked(messages, origin)
    CukesReport.build(html(messages.flatten), 'eli', origin)
  end

  def tagged(messages, tag)
    messages[0]['gherkinDocument']['feature']['tags'] = [{ 'name' => tag }]
    messages
  end

  def tagged_in(uri, tag)
    messages = scenario(uri, 'logs in', STEP, [[0, 'FAILED', 'boom']])
    messages[0]['gherkinDocument']['feature']['location'] = { 'line' => 2 }
    tagged(messages, tag)
  end

  def defined_step(messages, ids = ['d1'])
    messages[2]['testCase']['testSteps'][1]['stepDefinitionIds'] = ids
    definition = { 'id' => 'd1', 'pattern' => 'a user', 'sourceReference' => source_ref }
    messages.flatten + [{ 'stepDefinition' => definition }]
  end

  def source_ref
    { 'uri' => 'features/support/eli_steps.rb', 'location' => { 'line' => 3 } }
  end

  def with_background(messages)
    feature = messages[0]['gherkinDocument']['feature']
    step = { 'id' => 'b0', 'keyword' => 'Given ', 'keywordType' => 'Context', 'text' => 'a user' }
    feature['children'].unshift('background' => { 'steps' => [step] })
    messages[1]['pickle']['steps'][0]['astNodeIds'] = ['b0']
    messages
  end

  def outlined(messages, tag)
    feature = messages[0]['gherkinDocument']['feature']
    feature['children'][0]['scenario'] = outline(feature['children'][0]['scenario'], tag)
    messages[1]['pickle']['astNodeIds'] = %w[sc row1]
    messages
  end

  def outline(scenario, tag)
    header = { 'cells' => [{ 'value' => 'user' }] }
    body = { 'id' => 'row1', 'cells' => [{ 'value' => 'a' }] }
    example = { 'tags' => [{ 'name' => tag }], 'tableHeader' => header, 'tableBody' => [body] }
    scenario.merge('id' => 'sc', 'examples' => [example])
  end
end
