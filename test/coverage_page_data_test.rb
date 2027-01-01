require 'minitest/autorun'
require 'json'
require 'tmpdir'
require 'origin'
require 'coverage_page'

class CoveragePageDataTest < Minitest::Test
  ROOT = '/home/dev/proj'.freeze
  SHA = ('a' * 40).freeze

  def files
    {
      "#{ROOT}/lib/a.rb" => { 'lines' => [1, 0, nil, 0, 2, nil, 0],
                              'branches' => [{ 'type' => 'then', 'coverage' => 1 },
                                             { 'type' => 'else', 'coverage' => 0 }] },
      "#{ROOT}/lib/b.rb" => { 'lines' => [3, 3, 3] },
      "#{ROOT}/test/c.rb" => { 'lines' => [nil, nil] },
      '/elsewhere/gem/d.rb' => { 'lines' => [0] }
    }
  end

  def one_file(lines)
    { "#{ROOT}/lib/x.rb" => { 'lines' => lines } }
  end

  def build(coverage, origin = nil, root = ROOT)
    body = { 'meta' => { 'root' => root, 'timestamp' => '2027-01-01T10:00:00+01:00' }, 'coverage' => coverage }
    Dir.mktmpdir do |dir|
      path = File.join(dir, 'coverage.json')
      File.write(path, body.to_json)
      CoveragePage.build(path, 'eli', origin)
    end
  end

  def percent_of(lines)
    build(one_file(lines))['lines']['percent']
  end

  def names(nodes)
    nodes.map { |node| node['name'] }
  end

  def test_whole_run
    report = build(files)
    assert_equal 'coverage', report['kind']
    assert_equal 'eli', report['repo']
    assert_equal '2027-01-01T09:00:00Z', report['date']
    assert_equal 4, report['count']
    assert_equal({ 'covered' => 5, 'total' => 9, 'percent' => '55.5%' }, report['lines'])
    assert_equal({ 'covered' => 1, 'total' => 2, 'percent' => '50.0%' }, report['branches'])
  end

  def test_percent_is_cut
    assert_equal '66.6%', percent_of([1, 1, 0])
  end

  def test_percent_is_full_only_when_all_covered
    assert_equal '99.9%', percent_of(([1] * 999) + [0])
    assert_equal '100%', percent_of([1] * 1000)
  end

  def test_no_branches_is_nil
    assert_nil build(one_file([1, 0]))['branches']
  end

  def test_tree_order_and_sums
    tree = build(files)['tree']
    lib = tree[1]
    assert_equal %w[d.rb lib test], names(tree)
    assert_equal %w[a.rb b.rb], names(lib['children'])
    assert_equal 'lib', lib['path']
    assert_equal({ 'covered' => 5, 'total' => 8, 'percent' => '62.5%' }, lib['lines'])
  end

  def test_file_nodes_have_missed_ranges
    tree = build(files)['tree']
    a = tree[1]['children'][0]
    assert_equal({ 'type' => 'file', 'name' => 'a.rb', 'path' => 'lib/a.rb',
                   'lines' => { 'covered' => 2, 'total' => 5, 'percent' => '40.0%' },
                   'branches' => { 'covered' => 1, 'total' => 2, 'percent' => '50.0%' },
                   'missed' => [[2, 4], [7, 7]] }, a)
    assert_equal [[1, 1]], tree[0]['missed']
  end

  def test_file_without_branches_and_without_code
    tree = build(files)['tree']
    b = tree[1]['children'][1]
    assert_nil b['branches']
    assert_equal [], b['missed']
    c = tree[2]['children'][0]
    assert_equal({ 'covered' => 0, 'total' => 0, 'percent' => '100%' }, c['lines'])
  end

  def test_file_outside_root_is_base_name
    assert_equal 'd.rb', build(files)['tree'][0]['path']
  end

  def test_cukes_links_from_origin
    report = build(files, Origin.new('owner/repo', SHA, public: true))
    assert_equal 'https://github.com/owner/repo', report['source']
    assert_equal SHA, report['sha']
    refute build(files).key?('source')
  end

  def test_root_and_outside_paths_stay_out
    json = build(files, Origin.new('owner/repo', SHA, public: true)).to_json
    refute_includes json, ROOT
    refute_includes json, '/elsewhere'
  end

  def test_source_lines_stay_out
    lines = ['def a_long_source_line_one', 'def a_long_source_line_two']
    json = build({ "#{ROOT}/lib/s.rb" => { 'lines' => [1, 0], 'source' => lines } }).to_json
    lines.each { |line| refute_includes json, line }
  end
end
