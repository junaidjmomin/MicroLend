const { expect } = require('chai');
const { ethers, network } = require('hardhat');

if (network.name !== 'hardhat') {
  throw new Error('Smoke tests require the in-process Hardhat network');
}

describe('MicroLend local contract smoke tests', function () {
  let core, sbt, owner, borrower, lender;

  beforeEach(async function () {
    [owner, borrower, lender] = await ethers.getSigners();
    core = await (await ethers.getContractFactory('MicroLendCore')).deploy();
    sbt = await (await ethers.getContractFactory('MicroLendSBT')).deploy(await core.getAddress());
    await core.setSBTContract(await sbt.getAddress());
  });

  it('restricts borrower registration to the owner', async function () {
    await expect(core.connect(borrower).registerBorrower(borrower.address, ethers.ZeroHash))
      .to.be.revertedWithCustomError(core, 'OwnableUnauthorizedAccount');
  });

  it('funds, repays and mints a non-transferable credit token', async function () {
    const amount = ethers.parseEther('0.01');
    const stake = amount / 10n;
    await core.connect(owner).registerBorrower(borrower.address, ethers.ZeroHash);
    await core.setBorrowerProfile(borrower.address, amount, 10);
    await core.connect(borrower).createLoanRequest(amount, 1, 0, 'Local test', { value: stake });
    await core.connect(lender).fundLoan(0, { value: amount });
    await core.connect(borrower).repayEMI(0, { value: amount });
    const profile = await core.getBorrowerProfile(borrower.address);
    expect(profile.completedLoans).to.equal(1);
    expect(profile.creditTier).to.equal(1);
    expect(await sbt.hasSBT(borrower.address)).to.equal(true);
    const tokenId = await sbt.borrowerTokenId(borrower.address);
    await expect(sbt.connect(borrower).transferFrom(borrower.address, lender.address, tokenId))
      .to.be.revertedWith('SBT: non-transferable');
    expect(await sbt.tokenURI(tokenId)).to.match(/^data:application\/json;base64,/);
  });
});
