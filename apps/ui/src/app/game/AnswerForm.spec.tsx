import { act, fireEvent, render, screen } from '@testing-library/react';
import { AnswerForm } from './AnswerForm';

describe('AnswerForm', () => {
  it('allows one submission unless the server rejects it', async () => {
    let resolve: (accepted: boolean) => void = () => undefined;
    const onSubmit = jest.fn(() => new Promise<boolean>((r) => (resolve = r)));
    render(<AnswerForm onSubmit={onSubmit} />);

    fireEvent.change(screen.getByLabelText('Your answer'), { target: { value: 'Tuna fish' } });
    fireEvent.click(screen.getByRole('button', { name: 'Submit' }));
    fireEvent.click(screen.getByRole('button', { name: 'Submit' }));
    expect(onSubmit).toHaveBeenCalledTimes(1);
    expect(screen.getByRole('button', { name: 'Submit' })).toBeDisabled();

    await act(async () => resolve(false));
    expect(screen.getByRole('button', { name: 'Submit' })).toBeEnabled();
  });
});
