require_relative '../coverage_report'

module CoveragePage
  module Figures
    module_function

    def of(pair)
      covered, total = pair
      tenths = total.zero? ? 0 : covered * 1000 / total
      { 'covered' => covered, 'total' => total, 'percent' => CoverageReport.message(covered, total, tenths) }
    end

    def branches(pair)
      of(pair) if pair.last.positive?
    end

    def sum(pairs)
      [pairs.sum(&:first), pairs.sum(&:last)]
    end

    def ratio(figures)
      figures['total'].zero? ? 1 : Rational(figures['covered'], figures['total'])
    end
  end
end
