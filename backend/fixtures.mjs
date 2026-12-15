// The fixture is shipped for isolated local integration only.
export function sampleInterpretation(dream) {
  return {
    model: 'local-integration-fixture',
    usage: null,
    result: {
      summary: 'Notice a moment in the dream when a setting, choice, or feeling changed.',
      details: dream,
      symbols: 'Choose one detail that stood out and consider what it meant to you in the dream.',
      scenes: 'Think about what happened just before the scene changed.',
      emotion: 'Compare how you felt at the start with how you felt when the dream ended.',
      questions: 'What detail stayed with you? What personal association comes to mind?',
    },
  };
}
