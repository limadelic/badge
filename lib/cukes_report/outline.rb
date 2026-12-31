require_relative 'scenario'

module CukesReport
  module Outline
    module_function

    def of(pickle, index)
      ids = pickle.fetch('astNodeIds', [])
      outline = index[:scenarios][ids.first].to_h
      tables = outline.fetch('examples', [])
      table, row = body_row(tables, ids.last)
      return {} unless row

      placed = Scenario.present('table' => table, 'rowline' => row.dig('location', 'line'))
      { 'outline' => outline['name'], 'examples' => tables.map { |t| example(t) }, 'row' => values(row) }.merge(placed)
    end

    def body_row(tables, id)
      tables.each_with_index do |t, i|
        row = t.fetch('tableBody', []).find { |r| r['id'] == id }
        return [i, row] if row
      end
      nil
    end

    def example(table)
      rows = [table['tableHeader'], *table.fetch('tableBody', [])].compact.map { |row| values(row) }
      Scenario.present('keyword' => table['keyword'], 'name' => table['name'], 'rows' => rows)
    end

    def raw(pickle_step, gherkin)
      ran = ran_values(pickle_step)
      changed = file_values(gherkin).reject { |k, v| v == ran[k] }.compact
      changed.empty? ? {} : { 'raw' => changed }
    end

    def file_values(gherkin)
      { 'text' => gherkin['text'], 'doc' => doc(gherkin), 'table' => table(gherkin['dataTable']) }
    end

    def ran_values(pickle_step)
      argument = pickle_step['argument']
      { 'text' => pickle_step['text'], 'doc' => doc(argument), 'table' => table(argument&.dig('dataTable')) }
    end

    def doc(node)
      node&.dig('docString', 'content')
    end

    def table(data)
      data&.dig('rows')&.map { |row| values(row) }
    end

    def values(row)
      row['cells'].map { |c| c['value'] }
    end
  end
end
