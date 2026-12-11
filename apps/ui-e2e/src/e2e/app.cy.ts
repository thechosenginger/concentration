import { getGreeting } from '../support/app.po';

describe('home page', () => {
  beforeEach(() => cy.visit('/'));

  it('offers joining and hosting', () => {
    getGreeting().contains('Family Concentration');
    cy.contains('button', 'Join').should('be.disabled');
    cy.get('input[maxlength="6"]').type('abc123');
    cy.contains('button', 'Join').should('not.be.disabled').click();
    cy.location('pathname').should('eq', '/room/ABC123');
    cy.contains('h1', 'Join room ABC123');
  });
});
