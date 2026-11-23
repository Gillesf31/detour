/**
 * Driven port, on the server: tells a person from a robot, from the token
 * the page got for them and their address.
 */
export interface HumanCheck {
  accepts(token: string, visitor: string): Promise<boolean>;
}
