module CukesMessages
  URI = 'features/cli/a.feature'.freeze
  STEP = [{ 'text' => 'a user' }].freeze

  def html(messages)
    json = JSON.generate(messages).gsub('<') { '\x3C' }
    "<html><body><script>window.CUCUMBER_MESSAGES = #{json};</script></body></html>\n"
  end

  def report(messages)
    CukesReport.build(html(messages.flatten), 'eli')
  end

  def leaf(report)
    report.dig('tree', 0, 'children', 0, 'children', 0)
  end

  def shape(nodes)
    nodes.map { |n| "#{n['type']} #{n['name']}" }
  end

  def clock(key, seconds)
    { key => { 'timestamp' => { 'seconds' => seconds, 'nanos' => 0 } } }
  end

  def feature(uri, steps)
    children = steps.map.with_index do |step, i|
      { 'id' => "g#{i}", 'keyword' => 'Given ', 'keywordType' => 'Context', 'text' => step['text'] }
    end
    scenario = { 'scenario' => { 'steps' => children } }
    { 'gherkinDocument' => { 'uri' => uri, 'feature' => { 'name' => 'Login', 'children' => [scenario] } } }
  end

  def pickle_steps(steps)
    steps.map.with_index { |step, i| step.merge('id' => "p#{i}", 'astNodeIds' => ["g#{i}"]) }
  end

  def case_steps(steps)
    [{ 'id' => 'h', 'hookId' => 'hook' }] + steps.each_index.map { |i| { 'id' => "t#{i}", 'pickleStepId' => "p#{i}" } }
  end

  def attempt(case_id, run_id, results)
    started = { 'testCaseStarted' => { 'id' => run_id, 'testCaseId' => case_id } }
    finished = results.map do |key, status, message|
      result = { 'status' => status, 'duration' => { 'seconds' => 1, 'nanos' => 500_000_000 } }
      result['message'] = message if message
      step_id = key == :hook ? 'h' : "t#{key}"
      { 'testStepFinished' => { 'testCaseStartedId' => run_id, 'testStepId' => step_id, 'testStepResult' => result } }
    end
    [started, finished]
  end

  def scenario(uri, name, steps, *attempts)
    [
      feature(uri, steps),
      { 'pickle' => { 'id' => "p#{name}", 'uri' => uri, 'name' => name, 'steps' => pickle_steps(steps) } },
      { 'testCase' => { 'id' => "c#{name}", 'pickleId' => "p#{name}", 'testSteps' => case_steps(steps) } },
      attempts.each_with_index.map { |results, n| attempt("c#{name}", "r#{name}#{n}", results) }
    ]
  end
end
