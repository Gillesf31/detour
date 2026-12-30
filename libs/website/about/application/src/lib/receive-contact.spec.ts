import { ReceiveContact } from './receive-contact';

const request = {
  message: ' Hi ',
  email: ' marie@example.com ',
  token: 'once',
  visitor: '192.0.2.1',
};
function setup() {
  const flags = vi.fn(async () => ({ contact: true }));
  const save = vi.fn(async () => undefined);
  const accepts = vi.fn(async () => true);
  const reserve = vi.fn(async (): Promise<Date[]> => []);
  const release = vi.fn(async () => undefined);
  const receive = new ReceiveContact({
    flags,
    save,
    accepts,
    log: { reserve, release },
  });
  return { receive, flags, save, accepts, reserve, release };
}
describe('ReceiveContact', () => {
  it('saves only the trimmed fields after checking the visitor', async () => {
    const { receive, save, accepts, release } = setup();
    expect(await receive.execute(request)).toBe('saved');
    expect(accepts).toHaveBeenCalledWith('once', request.visitor);
    expect(save).toHaveBeenCalledExactlyOnceWith({
      message: 'Hi',
      email: 'marie@example.com',
    });
    expect(release).not.toHaveBeenCalled();
  });
  it('refuses a stale form and rechecks if contact goes off during verification', async () => {
    const { receive, save, flags, accepts, release } = setup();
    flags.mockResolvedValue({ contact: false });
    expect(await receive.execute(request)).toBe('disabled');
    expect(accepts).not.toHaveBeenCalled();
    flags.mockResolvedValueOnce({ contact: true });
    expect(await receive.execute(request)).toBe('disabled');
    expect(release).toHaveBeenCalledOnce();
    expect(save).not.toHaveBeenCalled();
  });
  it('turns down invalid fields and the fourth send before spending a token', async () => {
    const { receive, reserve, accepts, save, release } = setup();
    expect(await receive.execute({ ...request, email: 'marie@exemple' })).toBe(
      'invalid',
    );
    reserve.mockResolvedValue([new Date(), new Date(), new Date()]);
    expect(await receive.execute(request)).toBe('tooMany');
    expect(release).toHaveBeenCalledWith(request.visitor, expect.any(Date));
    expect(accepts).not.toHaveBeenCalled();
    expect(save).not.toHaveBeenCalled();
  });
  it('returns the slot after a failed check or save', async () => {
    const { receive, accepts, save, release } = setup();
    accepts.mockResolvedValueOnce(false);
    expect(await receive.execute(request)).toBe('notHuman');
    expect(save).not.toHaveBeenCalled();
    save.mockRejectedValueOnce(new Error('offline'));
    await expect(receive.execute(request)).rejects.toThrow('offline');
    expect(release).toHaveBeenCalledTimes(2);
  });
});
