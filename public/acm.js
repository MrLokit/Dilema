/**
 * Canonical short descriptions for the ACM Code of Ethics.
 * Shared by the API validator and the browser UI.
 */
export const ACM_PRINCIPLES = Object.freeze({
  '1.1': 'Contribute to society and to human well-being',
  '1.2': 'Avoid harm',
  '1.3': 'Be honest and trustworthy',
  '1.4': 'Be fair and take action not to discriminate',
  '1.5': 'Respect the work required to produce new ideas, inventions, creative works, and computing artifacts',
  '1.6': 'Respect privacy',
  '1.7': 'Honor confidentiality',
  '2.1': 'Strive to achieve high quality in both the processes and products of professional work',
  '2.2': 'Maintain high standards of professional competence, conduct, and ethical practice',
  '2.3': 'Know and respect existing rules pertaining to professional work',
  '2.4': 'Accept and provide appropriate professional review',
  '2.5': 'Give comprehensive and thorough evaluations of computer systems and their impacts, including analysis of possible risks',
  '2.6': 'Perform work only in areas of competence',
  '2.7': 'Foster public awareness and understanding of computing, related technologies, and their consequences',
  '2.8': 'Access computing and communication resources only when authorized or when compelled by the public good',
  '2.9': 'Design and implement systems that are robustly and usably secure',
  '3.1': 'Ensure that the public good is the central concern during all professional computing work',
  '3.2': 'Articulate, encourage acceptance of, and evaluate fulfillment of social responsibilities by members of the organization or group',
  '3.3': 'Manage personnel and resources to enhance the quality of working life',
  '3.4': 'Articulate, apply, and support policies and processes that reflect the principles of the Code',
  '3.5': 'Create opportunities for members of the organization or group to grow as professionals',
  '3.6': 'Use care when modifying or retiring systems',
  '3.7': 'Recognize and take special care of systems that become integrated into the infrastructure of society',
  '4.1': 'Uphold, promote, and respect the principles of the Code',
  '4.2': 'Treat violations of the Code as inconsistent with membership in the ACM'
});

export const ACM_PRINCIPLE_IDS = Object.freeze(Object.keys(ACM_PRINCIPLES));

/**
 * Friendly, pre-choice guidance for each principle. The UI collects every
 * principle any choice in a dilemma can violate and shows these sentences
 * before the first decision.
 */
export const ACM_HINTS = Object.freeze({
  '1.1': 'You should be more focused on contributing to society and human well-being.',
  '1.2': 'You should be more careful to avoid causing harm.',
  '1.3': 'You should be more honest and trustworthy.',
  '1.4': 'You should be more fair and avoid discrimination.',
  '1.5':
    "You should be more respectful of others' work and give credit for ideas, inventions, and creative work.",
  '1.6': 'You should be more respectful of user privacy.',
  '1.7': 'You should be more careful about honoring confidentiality.',
  '2.1': 'You should be more focused on high quality in your professional work.',
  '2.2':
    'You should hold yourself to higher standards of professional competence, conduct, and ethical practice.',
  '2.3':
    'You should be more aware of and respect the rules that apply to your professional work.',
  '2.4': 'You should be more open to giving and receiving appropriate professional review.',
  '2.5':
    'You should be more thorough in evaluating computer systems and the risks they may create.',
  '2.6': 'You should stay within your areas of professional competence.',
  '2.7':
    'You should do more to foster public awareness and understanding of computing and its consequences.',
  '2.8':
    'You should be more careful to access computing and communication resources only when authorized or for the public good.',
  '2.9': 'You should be more focused on designing systems that are robust and secure.',
  '3.1': 'You should put the public good at the center of your professional computing work.',
  '3.2':
    'You should do more to encourage and evaluate social responsibility in your organization or group.',
  '3.3': 'You should be more attentive to the quality of working life for your colleagues.',
  '3.4':
    'You should do more to support policies and processes that reflect the principles of the Code.',
  '3.5': 'You should create more opportunities for others to grow as professionals.',
  '3.6': 'You should be more careful when modifying or retiring systems.',
  '3.7':
    'You should take special care with systems that become integrated into the infrastructure of society.',
  '4.1': 'You should do more to uphold, promote, and respect the principles of the Code.',
  '4.2': 'You should treat violations of the Code as inconsistent with membership in the ACM.'
});
