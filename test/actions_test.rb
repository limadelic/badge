require 'minitest/autorun'

class ActionsTest < Minitest::Test
  ROOT = File.expand_path('..', __dir__)
  LIB_RUN = %r{\.\./lib/([\w/]+\.rb)}

  def actions
    Dir[File.join(ROOT, '*/action.yml')]
  end

  def test_every_action_runs_a_lib_file_that_exists
    actions.each do |action|
      File.read(action).scan(LIB_RUN).flatten.each do |file|
        assert File.file?(File.join(ROOT, 'lib', file)), "#{action} runs missing lib/#{file}"
      end
    end
  end
end
