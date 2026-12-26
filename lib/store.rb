require 'json'
require 'open3'

module Store
  class Error < StandardError; end

  DEPLOY = /\Agithub-pages(-\d+)?\z/

  module_function

  def last_deploy(env, api = method(:gh))
    all_artifacts(env, api)
      .select { |artifact| deploy?(artifact) }
      .max_by { |artifact| artifact['created_at'] }
  end

  def all_artifacts(env, api)
    artifacts = []
    page = 1
    loop do
      batch = JSON.parse(api.call(artifacts_path(env, page))).fetch('artifacts')
      return artifacts if batch.empty?

      artifacts.concat(batch)
      page += 1
    end
  end

  def output(deploy)
    ["run_id=#{deploy&.dig('workflow_run', 'id')}", "name=#{deploy&.fetch('name')}"]
  end

  def deploy?(artifact)
    !artifact['expired'] && DEPLOY.match?(artifact['name'])
  end

  def artifacts_path(env, page)
    "repos/#{env.fetch('REPO')}/actions/artifacts?per_page=100&page=#{page}"
  end

  def gh(path)
    out, err, status = Open3.capture3('gh', 'api', path)
    raise Error, "gh api #{path} failed: #{err.strip}" unless status.success?

    out
  rescue Errno::ENOENT
    raise Error, 'gh not found on PATH'
  end
end

if __FILE__ == $PROGRAM_NAME
  begin
    puts Store.output(Store.last_deploy(ENV))
  rescue Store::Error => e
    warn "store: #{e.message}"
    exit 1
  end
end
