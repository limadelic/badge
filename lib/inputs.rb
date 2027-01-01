require_relative 'draw'

module Inputs
  module_function

  def check(env)
    check_label(env.fetch('LABEL'))
    check_given(env, 'MESSAGE', 'gave no message')
    check_given(env, 'COLOR', 'gave no color')
    check_files(env)
    Draw.check(env)
  end

  def check_label(label)
    return unless label.empty? || label.include?('/')

    raise Make::Error, "LABEL must be a bare name: #{label.inspect}"
  end

  def check_given(env, name, gave)
    return unless env.fetch(name).empty?

    raise Make::Error, "#{name} is empty. The report step before this one #{gave}: read its error."
  end

  def check_files(env)
    env.fetch('FILES', '').split.each do |file|
      raise Make::Error, "FILES has no such file: #{file}. Write it before this step." unless File.exist?(file)
    end
  end
end
