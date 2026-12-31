module SpecsReport
  class Scan
    EXAMPLES = %w[it specify example its scenario xit fit xspecify xexample fexample fspecify].freeze
    GROUPS = %w[describe context xdescribe xcontext fdescribe fcontext].freeze
    SETUPS = %w[let let! subject subject! before after around include].freeze
    SHARED = %w[shared_examples shared_examples_for shared_context include_examples include_context].freeze
    SHARED_DEFS = %w[shared_examples shared_examples_for shared_context].freeze
    EXPECTS = %w[expect is_expected to not_to to_not allow allow_any_instance_of expect_any_instance_of
                 receive receive_messages and_return and_raise and_call_original with].freeze
    HOOKS = %w[to not_to to_not].freeze

    attr_reader :kinds, :literals, :titles, :examples, :groups, :shared

    def initialize
      @kinds = {}
      @literals = []
      @titles = []
      @examples = {}
      @groups = []
      @shared = []
      @matchers = []
    end

    def run(root)
      walk(root)
      @matchers.each { |offset| @kinds[offset] = 'matcher' if @kinds[offset] == 'call' }
      self
    end

    def self.example?(name)
      EXAMPLES.include?(name) || name.start_with?('it_')
    end

    private

    def walk(node)
      note(node)
      node.compact_child_nodes.each { |child| walk(child) }
    end

    def note(node)
      case node.type
      when :call_node then call(node)
      when :symbol_node then literal(node, 'symbol', true)
      when :interpolated_symbol_node then literal(node, 'symbol', false)
      when :regular_expression_node then literal(node, 'regexp', true)
      when :interpolated_regular_expression_node then literal(node, 'regexp', false)
      when :array_node then array(node)
      end
    end

    def call(node)
      name = node.name.to_s
      mark_name(node, name)
      note_block(node, name)
      add_example(node) if Scan.example?(name)
      title(node) if GROUPS.include?(name) || EXAMPLES.include?(name)
      hook(node) if HOOKS.include?(name)
    end

    def add_example(node)
      line = node.location.start_line
      held = @examples[line]
      @examples[line] = node if held.nil? || held.location.end_line < node.location.end_line
    end

    def note_block(node, name)
      return unless node.block

      @groups << node if GROUPS.include?(name)
      @shared << node if SHARED_DEFS.include?(name)
    end

    def mark_name(node, name)
      return unless node.message_loc&.slice&.match?(/\A[[:alpha:]_]/)

      @kinds[node.message_loc.start_offset] = name_kind(name)
    end

    def name_kind(name)
      return 'expect' if EXPECTS.include?(name)
      return 'block' if blockish?(name)

      'call'
    end

    def blockish?(name)
      EXAMPLES.include?(name) || GROUPS.include?(name) || SETUPS.include?(name) ||
        SHARED.include?(name) || name.start_with?('it_')
    end

    def title(node)
      arg = node.arguments&.arguments&.first
      return unless %i[string_node interpolated_string_node].include?(arg&.type)

      @titles << [arg.location.start_offset, arg.location.end_offset]
    end

    def hook(node)
      root = matcher_root(node.arguments&.arguments&.first)
      @matchers << root.message_loc.start_offset if root&.message_loc
    end

    def matcher_root(node)
      return unless node&.type == :call_node

      root = node
      root = root.receiver while root.receiver&.type == :call_node
      root
    end

    def literal(node, kind, plain)
      @literals << [node.location.start_offset, node.location.end_offset, kind, plain]
    end

    def array(node)
      return unless node.opening_loc&.slice&.start_with?('%i')

      literal(node, 'symbol', true)
    end
  end
end
