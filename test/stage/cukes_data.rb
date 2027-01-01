require 'json'
require 'cukes_report'

module StageCukes
  URI = 'features/cli/login.feature'.freeze
  EXAMPLE = {
    'keyword' => 'Examples', 'name' => 'Tools',
    'tableHeader' => { 'id' => 'h', 'location' => { 'line' => 0 }, 'cells' => [{ 'value' => 'tool' }] },
    'tableBody' => [{ 'id' => 'r', 'location' => { 'line' => 0 }, 'cells' => [{ 'value' => 'Edit' }] }]
  }.freeze
  TEXT = { 'bg' => 'a registered user', 'k1' => 'a file', 'k2' => 'the home page is shown', 'k3' => 'a Edit' }.freeze

  module_function

  def report
    html = "<script>window.CUCUMBER_MESSAGES = #{JSON.generate(messages)};</script>"
    CukesReport.build(html, 'eli')
  end

  def messages
    [{ 'gherkinDocument' => { 'uri' => URI, 'feature' => feature } }, *pickles]
  end

  def feature
    {
      'name' => 'Login', 'keyword' => 'Feature', 'tags' => [{ 'name' => '@cli' }], 'description' => '',
      'children' => [
        { 'background' => { 'keyword' => 'Background', 'name' => 'a stored user',
                            'steps' => [gstep('bg', TEXT['bg'])] } },
        { 'rule' => { 'keyword' => 'Rule', 'name' => 'users log in', 'children' => [scenario, outline] } }
      ]
    }
  end

  def scenario
    { 'scenario' => { 'id' => 's1', 'keyword' => 'Scenario', 'name' => 'user logs in', 'tags' => [],
                      'location' => { 'line' => 5 },
                      'steps' => [gstep('k1', TEXT['k1'], doc: 'foo: 1'),
                                  gstep('k2', TEXT['k2'], keyword: 'Then ', type: 'Outcome')] } }
  end

  def outline
    { 'scenario' => { 'id' => 's2', 'keyword' => 'Scenario Outline', 'name' => 'uses <tool>',
                      'tags' => [{ 'name' => '@repo' }], 'location' => { 'line' => 12 },
                      'steps' => [gstep('k3', 'a <tool>')], 'examples' => [EXAMPLE] } }
  end

  def gstep(id, text, keyword: 'Given ', type: 'Context', doc: nil)
    { 'id' => id, 'keyword' => keyword, 'keywordType' => type, 'text' => text, 'location' => { 'line' => 0 },
      'docString' => doc && { 'content' => doc } }.compact
  end

  def pickles
    pickle('s1', 'user logs in', [%w[bg], %w[k1], %w[k2 FAILED boom]]) +
      pickle('s2', 'uses Edit', [%w[k3]], %w[s2 r])
  end

  def pickle(id, name, steps, ast = [id])
    pick = { 'pickle' => { 'id' => "pk#{id}", 'uri' => URI, 'name' => name, 'astNodeIds' => ast,
                           'steps' => steps.map { |gid, *| pstep(gid) } } }
    test = { 'testCase' => { 'id' => "c#{id}", 'pickleId' => "pk#{id}", 'testSteps' => test_steps(steps) } }
    started = { 'testCaseStarted' => { 'id' => "r#{id}", 'testCaseId' => "c#{id}" } }
    [pick, test, started, *steps.map { |gid, status, message| finished(id, gid, status || 'PASSED', message) }]
  end

  def test_steps(steps)
    [{ 'id' => 'h', 'hookId' => 'hook' }] + steps.map { |gid, *| { 'id' => "t#{gid}", 'pickleStepId' => "p#{gid}" } }
  end

  def finished(id, gid, status, message)
    result = { 'status' => status, 'duration' => { 'seconds' => 0, 'nanos' => 1 }, 'message' => message }.compact
    { 'testStepFinished' => { 'testCaseStartedId' => "r#{id}", 'testStepId' => "t#{gid}", 'testStepResult' => result } }
  end

  def pstep(id)
    { 'id' => "p#{id}", 'astNodeIds' => [id], 'text' => TEXT[id], 'argument' => argument(id) }.compact
  end

  def argument(id)
    { 'docString' => { 'content' => 'foo: 1' } } if id == 'k1'
  end
end
