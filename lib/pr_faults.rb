class PrFaults
  def initialize(open)
    @numbers = []
    @open = open
  end

  def add(dir)
    @numbers << dir if dir&.match?(/\A\d+\z/)
  end

  def settle
    return 0 if @numbers.empty?

    closed = @numbers.uniq - @open.call
    closed.each { |number| puts "PR #{number} was closed meanwhile, its page is not checked" }
    closed.sum { |number| @numbers.count(number) }
  end
end
